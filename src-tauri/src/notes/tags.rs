use super::*;
#[cfg(test)]
mod reliability;
use std::collections::{HashMap, HashSet};

const STALE: &str = "Tags changed elsewhere. Reopen the workspace before editing tags.";
const INVALID: &str =
    "Check the tag name, description and color. Deleted names are reserved until restored.";
const LIMIT: &str = "A document can have at most 100 active tags. Remove a tag first.";
pub(super) fn now() -> Result<i64> {
    Ok(std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|_| ERROR)?
        .as_millis() as i64)
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Tag {
    id: String,
    name: String,
    description: String,
    color: String,
    created: i64,
    modified: i64,
    deleted: bool,
    documents: Vec<String>,
}
#[derive(Serialize, Deserialize, Default)]
pub struct Catalog {
    version: u32,
    tags: Vec<Tag>,
}
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase", deny_unknown_fields)]
pub enum Change {
    Create {
        id: String,
        name: String,
        description: String,
        color: String,
    },
    Edit {
        id: String,
        name: String,
        description: String,
        color: String,
    },
    Delete {
        id: String,
    },
    Restore {
        id: String,
    },
    Recover {
        ids: Vec<String>,
        name: Option<String>,
    },
    Purge {
        ids: Vec<String>,
    },
    Merge {
        id: String,
        target: String,
    },
    Add {
        documents: Vec<(String, u32)>,
        ids: Vec<String>,
    },
    Remove {
        documents: Vec<(String, u32)>,
        ids: Vec<String>,
    },
}
fn validate(name: &str, description: &str, color: &str) -> Result<()> {
    if name.is_empty()
        || name.trim() != name
        || name.starts_with('#')
        || name.encode_utf16().count() > 60
        || name.chars().any(char::is_control)
        || description.encode_utf16().count() > 500
        || description
            .chars()
            .any(|c| c.is_control() && !matches!(c, '\n' | '\r' | '\t'))
        || !matches!(
            color,
            "sage" | "olive" | "sand" | "amber" | "rose" | "lavender" | "slate" | "teal" | "gray"
        )
    {
        return Err(INVALID);
    }
    Ok(())
}
impl Catalog {
    fn check(&self) -> Result<()> {
        let mut names = HashSet::new();
        let mut ids = HashSet::new();
        let mut counts = HashMap::new();
        for tag in &self.tags {
            if !valid_id(&tag.id)
                || !ids.insert(&tag.id)
                || (!tag.deleted && !names.insert(tag.name.to_lowercase()))
            {
                return Err(INVALID);
            }
            let mut unique = HashSet::new();
            for doc in &tag.documents {
                if !unique.insert(doc) {
                    return Err(ERROR);
                }
                if !tag.deleted {
                    let count = counts.entry(doc).or_insert(0);
                    *count += 1;
                    if *count > 100 {
                        return Err(LIMIT);
                    }
                }
            }
        }
        Ok(())
    }
    fn store(&mut self, db: &Connection) -> Result<()> {
        self.check()?;
        let prev = self.version;
        self.version = prev.checked_add(1).ok_or(ERROR)?;
        let bytes = transform(&serde_json::to_vec(self).map_err(|_| ERROR)?, true)?;
        if db
            .execute(
                "UPDATE tag_catalog SET version=version+1,payload=? WHERE version=?",
                params![bytes, prev],
            )
            .map_err(|_| ERROR)?
            != 1
        {
            return Err(CONFLICT);
        }
        Ok(())
    }
    fn load(db: &Connection, version: Option<u32>) -> Result<Self> {
        let (v, bytes): (u32, Vec<u8>) = db
            .query_row("SELECT version,payload FROM tag_catalog", [], |r| {
                Ok((r.get(0)?, r.get(1)?))
            })
            .map_err(|_| ERROR)?;
        if version.is_some_and(|expected| expected != v) {
            return Err(STALE);
        }
        let mut catalog: Self =
            serde_json::from_slice(&transform(&bytes, false)?).map_err(|_| ERROR)?;
        if catalog.version != v {
            return Err(ERROR);
        }
        for t in catalog.tags.iter_mut().filter(|t| t.deleted) {
            let mut seen = HashSet::new();
            t.documents.retain(|id| seen.insert(id.clone()));
        }
        Ok(catalog)
    }
    fn active(&mut self, id: &str) -> Result<&mut Tag> {
        self.tags
            .iter_mut()
            .find(|t| t.id == id && !t.deleted)
            .ok_or(CONFLICT)
    }
    fn available(&self, name: &str, id: &str) -> Result<()> {
        let key = name.to_lowercase();
        if self
            .tags
            .iter()
            .any(|t| t.id != id && t.name.to_lowercase() == key)
        {
            return Err(INVALID);
        }
        Ok(())
    }
    fn recover(
        &mut self,
        db: &Connection,
        ids: Vec<String>,
        name: Option<String>,
        time: i64,
    ) -> Result<()> {
        let selected = selection(ids)?;
        if name.is_some() && selected.len() != 1 {
            return Err(INVALID);
        }
        if let Some(value) = &name {
            self.available(value, "")?;
        }
        let mut found = 0;
        for tag in &mut self.tags {
            if selected.contains(&tag.id) && tag.deleted {
                if let Some(value) = &name {
                    validate(value, &tag.description, &tag.color)?;
                    tag.name = value.clone();
                }
                tag.deleted = false;
                tag.modified = time;
                found += 1;
            }
        }
        if found != selected.len() {
            return Err(STALE);
        }
        let mut exists = db
            .prepare_cached("SELECT 1 FROM documents WHERE id=?")
            .map_err(|_| ERROR)?;
        for tag in self.tags.iter_mut().filter(|t| selected.contains(&t.id)) {
            let mut seen = HashSet::new();
            let mut valid = Vec::new();
            for id in &tag.documents {
                if valid_id(id) && seen.insert(id) && exists.exists([id]).map_err(|_| ERROR)? {
                    valid.push(id.clone())
                }
            }
            tag.documents = valid;
        }
        Ok(())
    }
    fn change(&mut self, db: &Connection, change: Change) -> Result<()> {
        let time = now()?;
        let add = matches!(change, Change::Add { .. });
        match change {
            Change::Create {
                id,
                name,
                description,
                color,
            } => {
                validate(&name, &description, &color)?;
                self.available(&name, &id)?;
                self.tags.push(Tag {
                    id,
                    name,
                    description,
                    color,
                    created: time,
                    modified: time,
                    deleted: false,
                    documents: vec![],
                });
            }
            Change::Edit {
                id,
                name,
                description,
                color,
            } => {
                validate(&name, &description, &color)?;
                self.available(&name, &id)?;
                let t = self.active(&id)?;
                t.name = name;
                t.description = description;
                t.color = color;
                t.modified = time;
            }
            Change::Delete { id } => {
                let t = self.active(&id)?;
                t.deleted = true;
                t.modified = time;
            }
            Change::Restore { id } => self.recover(db, vec![id], None, time)?,
            Change::Recover { ids, name } => self.recover(db, ids, name, time)?,
            Change::Purge { ids } => {
                let selected = selection(ids)?;
                let len = self.tags.len();
                self.tags
                    .retain(|t| !t.deleted || !selected.contains(&t.id));
                if len - self.tags.len() != selected.len() {
                    return Err(STALE);
                }
            }
            Change::Merge { id, target } => {
                if id == target {
                    return Err(INVALID);
                }
                let source = self.active(&id)?.documents.clone();
                let dest = self.active(&target)?;
                let seen: HashSet<_> = dest.documents.iter().cloned().collect();
                dest.documents
                    .extend(source.into_iter().filter(|d| !seen.contains(d)));
                dest.modified = time;
                self.tags.retain(|t| t.id != id);
            }
            Change::Add { documents, ids } | Change::Remove { documents, ids } => {
                if documents.is_empty()
                    || documents.len() > 48
                    || ids.is_empty()
                    || ids.len() > self.tags.len()
                    || ids.iter().collect::<HashSet<_>>().len() != ids.len()
                {
                    return Err(INVALID);
                }
                let mut selected = HashSet::new();
                for (id, rev) in documents {
                    let bytes: Vec<u8> = db
                        .query_row(
                            "SELECT summary FROM documents WHERE id=? AND revision=?",
                            params![id, rev],
                            |r| r.get(0),
                        )
                        .map_err(|_| CONFLICT)?;
                    let n: Summary =
                        serde_json::from_slice(&transform(&bytes, false)?).map_err(|_| ERROR)?;
                    if n.id != id
                        || n.revision != rev
                        || !matches!(n.status, Status::Active)
                        || !selected.insert(id)
                    {
                        return Err(CONFLICT);
                    }
                }
                let requested: HashSet<_> = ids.into_iter().collect();
                let mut found = 0;
                for t in self
                    .tags
                    .iter_mut()
                    .filter(|t| !t.deleted && requested.contains(&t.id))
                {
                    found += 1;
                    t.documents.retain(|d| !selected.contains(d));
                    if add {
                        t.documents.extend(selected.iter().cloned());
                    }
                    t.modified = time;
                }
                if found != requested.len() {
                    return Err(STALE);
                }
            }
        }
        self.store(db)
    }
}

fn selection(ids: Vec<String>) -> Result<HashSet<String>> {
    let len = ids.len();
    let unique: HashSet<_> = ids.into_iter().collect();
    if !(1..=48).contains(&len) || unique.len() != len || unique.iter().any(|id| !valid_id(id)) {
        return Err(INVALID);
    }
    Ok(unique)
}

pub(super) fn unlink(db: &Connection, version: u32, ids: &HashSet<String>) -> Result<Catalog> {
    let mut catalog = Catalog::load(db, Some(version))?;
    for tag in &mut catalog.tags {
        tag.documents.retain(|d| !ids.contains(d))
    }
    catalog.store(db)?;
    Ok(catalog)
}

// Called inside the migration transaction. Never read or rewrite media bodies.
pub fn migrate(db: &Connection) -> Result<()> {
    let mut catalog = Catalog::default();
    let mut indices: HashMap<String, usize> = HashMap::new();
    let time = now()?;
    for mut note in list(db)? {
        if note.tags.is_empty() {
            continue;
        }
        let mut seen = HashSet::new();
        for name in std::mem::take(&mut note.tags) {
            let key = name.to_lowercase();
            if !seen.insert(key.clone()) {
                continue;
            }
            if !indices.contains_key(&key) {
                let id = db
                    .query_row("SELECT lower(hex(randomblob(16)))", [], |r| {
                        r.get::<_, String>(0)
                    })
                    .map_err(|_| ERROR)?;
                let id = format!(
                    "{}-{}-{}-{}-{}",
                    &id[..8],
                    &id[8..12],
                    &id[12..16],
                    &id[16..20],
                    &id[20..]
                );
                indices.insert(key.clone(), catalog.tags.len());
                catalog.tags.push(Tag {
                    id,
                    name,
                    description: String::new(),
                    color: "sage".into(),
                    created: time,
                    modified: time,
                    deleted: false,
                    documents: vec![],
                });
            }
            catalog.tags[indices[&key]].documents.push(note.id.clone());
        }
        let bytes = transform(&serde_json::to_vec(&note).map_err(|_| ERROR)?, true)?;
        db.execute(
            "UPDATE documents SET summary=? WHERE id=?",
            params![bytes, note.id],
        )
        .map_err(|_| ERROR)?;
    }
    db.execute("INSERT INTO tag_catalog VALUES(1,0,x'')", [])
        .map_err(|_| ERROR)?;
    catalog.store(db)
}

#[tauri::command]
pub async fn list_notes(app: tauri::AppHandle) -> Result<(Vec<Summary>, Catalog, u8)> {
    let mut db = connect(app)?;
    let tx = db.transaction().map_err(|_| ERROR)?;
    let notes = list(&tx)?;
    let catalog = Catalog::load(&tx, None)?;
    let ids: HashSet<_> = notes.iter().map(|n| &n.id).collect();
    catalog.check()?;
    if notes.iter().any(|n| !n.tags.is_empty())
        || catalog
            .tags
            .iter()
            .filter(|t| !t.deleted)
            .flat_map(|t| &t.documents)
            .any(|id| !ids.contains(id))
    {
        return Err(
            "Tag links are inconsistent. Preserve this database and check for older app versions.",
        );
    }
    let retention = tx
        .query_row(
            "SELECT days FROM recovery_preferences WHERE singleton=1",
            [],
            |r| r.get(0),
        )
        .map_err(|_| ERROR)?;
    Ok((notes, catalog, retention))
}
#[tauri::command]
pub async fn change_tags(app: tauri::AppHandle, version: u32, change: Change) -> Result<Catalog> {
    let mut db = connect(app)?;
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(|_| ERROR)?;
    let mut catalog = Catalog::load(&tx, Some(version))?;
    catalog.change(&tx, change)?;
    tx.commit().map_err(|_| ERROR)?;
    Ok(catalog)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct EditorTags {
    version: u32,
    additions: Vec<(String, String)>,
}
fn write(
    db: &mut Connection,
    mut note: Summary,
    content: Value,
    update: Option<EditorTags>,
) -> Result<(u32, Option<Catalog>)> {
    // Reserve the writer before reading revisions. Protected history can save concurrently.
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(storage_error)?;
    if note.status != Status::Active
        || (note.revision != 0
            && recovery::summary(&tx, &note.id, note.revision)?.status != Status::Active)
    {
        return Err(CONFLICT);
    }
    let mut result = None;
    let names = std::mem::take(&mut note.tags);
    if let Some(update) = update {
        let mut catalog = Catalog::load(&tx, Some(update.version))?;
        let time = now()?;
        let mut wanted: HashSet<_> = names.into_iter().collect();
        if wanted.len() > 100 || update.additions.len() > 100 {
            return Err(LIMIT);
        }
        for (id, name) in update.additions {
            validate(&name, "", "sage")?;
            catalog.available(&name, &id)?;
            if !wanted.contains(&name) {
                return Err(INVALID);
            }
            catalog.tags.push(Tag {
                id,
                name,
                description: String::new(),
                color: "sage".into(),
                created: time,
                modified: time,
                deleted: false,
                documents: vec![],
            });
        }
        for tag in catalog.tags.iter_mut().filter(|t| !t.deleted) {
            let include = wanted.remove(&tag.name);
            if include != tag.documents.contains(&note.id) {
                if include {
                    tag.documents.push(note.id.clone())
                } else {
                    tag.documents.retain(|d| *d != note.id)
                }
                tag.modified = time;
            }
        }
        if !wanted.is_empty() {
            return Err(CONFLICT);
        }
        catalog.store(&tx)?;
        result = Some(catalog);
    }
    let revision = save(&tx, note, content)?;
    tx.commit().map_err(storage_error)?;
    Ok((revision, result))
}
#[tauri::command]
pub async fn save_note(
    app: tauri::AppHandle,
    note: Summary,
    content: Value,
    update: Option<EditorTags>,
) -> Result<(u32, Option<Catalog>)> {
    write(&mut connect(app)?, note, content, update)
}

#[cfg(test)]
pub(super) mod tests {
    use super::*;
    pub(crate) const A: &str = "11111111-1111-1111-1111-111111111111";
    pub(crate) const B: &str = "22222222-2222-2222-2222-222222222222";
    pub(crate) fn fixture() -> Connection {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(include_str!("../../migrations/002_notes.sql"))
            .unwrap();
        db.execute_batch(include_str!("../../migrations/003_journal.sql"))
            .unwrap();
        for (id, tags, journal) in [
            (A, vec!["shared", "extra"], None),
            (
                B,
                vec!["shared"],
                Some(Journal {
                    date: "2026-12-15".into(),
                    prompt: None,
                    dismissed: false,
                }),
            ),
        ] {
            let note = Summary {
                id: id.into(),
                revision: 0,
                title: "private title".into(),
                text: "preserved".into(),
                tags: tags.into_iter().map(String::from).collect(),
                favorite: true,
                created: 1,
                modified: 2,
                status: Status::Active,
                lifecycle: None,
                notebook: String::new(),
                folder: String::new(),
                journal,
                calendar_date: None,
            };
            save(&db, note, serde_json::json!({"type":"doc","content":[]})).unwrap();
        }
        db.execute_batch(include_str!("../../migrations/005_tags.sql"))
            .unwrap();
        migrate(&db).unwrap();
        db
    }
    #[test]

    fn lifecycle_roundtrip_keeps_body_and_metadata_and_rejects_stale_writes() {
        use recovery::{apply, Action::*};
        let mut db = fixture();
        let mut note = recovery::summary(&db, A, 1).unwrap();
        note.calendar_date = Some("2026-12-01".into());
        let doc = serde_json::json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"preserved","marks":[{"type":"bold"}]}]}]});
        note.revision = write(&mut db, note.clone(), doc.clone(), None).unwrap().0;
        let body = |db: &Connection| {
            db.query_row("SELECT document FROM documents WHERE id=?", [A], |row| {
                row.get::<_, Vec<u8>>(0)
            })
            .unwrap()
        };
        let original = body(&db);
        let batch = |a, b| vec![(A.to_string(), a), (B.to_string(), b)];
        assert!(apply(&mut db, 1, batch(2, 1), Purge).is_err());
        assert!(apply(&mut db, 1, batch(2, 9), Archive).is_err());
        assert!(apply(&mut db, 1, vec![(A.into(), 2), (A.into(), 2)], Archive).is_err());
        apply(&mut db, 1, batch(2, 1), Archive).unwrap();
        assert!(apply(&mut db, 1, batch(3, 2), Purge).is_err());
        assert!(write(&mut db, note.clone(), doc.clone(), None).is_err());
        apply(&mut db, 1, batch(3, 2), Trash).unwrap();
        note.revision = 4;
        assert!(write(&mut db, note.clone(), doc.clone(), None).is_err());
        assert!(apply(&mut db, 1, batch(4, 3), Trash).is_err());
        let (patches, _) = apply(&mut db, 1, batch(4, 3), Restore).unwrap();
        assert!(patches.iter().all(|p| p.status == Status::Archived));
        assert!(apply(&mut db, 1, batch(4, 3), Restore).is_err());
        apply(&mut db, 1, batch(5, 4), Restore).unwrap();
        assert_eq!(body(&db), original);
        assert_eq!(read(&db, A, 6).unwrap(), doc);
        let saved = recovery::summary(&db, A, 6).unwrap();
        assert_eq!(saved.calendar_date, note.calendar_date);
        assert!(
            saved.favorite
                && saved.modified == 2
                && saved.created == 1
                && saved.status == Status::Active
        );
        assert_eq!(
            recovery::summary(&db, B, 5).unwrap().journal.unwrap().date,
            "2026-12-15"
        );
        assert_eq!(Catalog::load(&db, Some(1)).unwrap().tags.len(), 2);
        write(&mut db, saved, doc.clone(), None).unwrap();
        assert_eq!(read(&db, A, 7).unwrap(), doc);
    }

    #[test]
    fn purge_cleans_live_and_deleted_links_or_rolls_back_every_row() {
        use recovery::{apply, Action::*};
        let mut db = fixture();
        let mut c = Catalog::load(&db, None).unwrap();
        let extra = c
            .tags
            .iter()
            .find(|t| t.name == "extra")
            .unwrap()
            .id
            .clone();
        c.change(&db, Change::Delete { id: extra.clone() }).unwrap();
        apply(&mut db, 2, vec![(A.into(), 1), (B.into(), 1)], Trash).unwrap();
        assert!(apply(&mut db, 1, vec![(A.into(), 2), (B.into(), 2)], Purge).is_err());
        assert_eq!(list(&db).unwrap().len(), 2);
        apply(&mut db, 2, vec![(A.into(), 2)], Purge).unwrap();
        assert!(apply(&mut db, 3, vec![(A.into(), 2)], Purge).is_err());
        assert!(read(&db, A, 2).is_err());
        let mut c = Catalog::load(&db, Some(3)).unwrap();
        assert!(c.tags.iter().all(|t| !t.documents.contains(&A.to_string())));
        c.change(
            &db,
            Change::Recover {
                ids: vec![extra.clone()],
                name: None,
            },
        )
        .unwrap();
        assert!(c.active(&extra).unwrap().documents.is_empty());
        assert!(c
            .change(
                &db,
                Change::Purge {
                    ids: vec![extra.clone()]
                }
            )
            .is_err());
        c.change(&db, Change::Delete { id: extra.clone() }).unwrap();
        c.change(&db, Change::Purge { ids: vec![extra] }).unwrap();
        apply(&mut db, c.version, vec![(B.into(), 2)], Restore).unwrap();
        assert_eq!(recovery::summary(&db, B, 3).unwrap().status, Status::Active);
        assert_eq!(c.tags[0].documents, [B]);
    }

    #[test]
    fn bulk_tag_recovery_and_purge_preserve_documents() {
        let mut db = fixture();
        let mut c = Catalog::load(&db, None).unwrap();
        let ids: Vec<_> = c.tags.iter().map(|t| t.id.clone()).collect();
        let delete = |c: &mut Catalog, db: &Connection| {
            for id in &ids {
                c.change(db, Change::Delete { id: id.clone() }).unwrap()
            }
        };
        delete(&mut c, &db);
        recovery::apply(
            &mut db,
            c.version,
            vec![(A.into(), 1)],
            recovery::Action::Archive,
        )
        .unwrap();
        recovery::apply(
            &mut db,
            c.version,
            vec![(B.into(), 1)],
            recovery::Action::Trash,
        )
        .unwrap();
        assert!(c
            .change(
                &db,
                Change::Recover {
                    ids: vec![ids[0].clone(), ids[0].clone()],
                    name: None
                }
            )
            .is_err());
        c.change(
            &db,
            Change::Recover {
                ids: ids.clone(),
                name: None,
            },
        )
        .unwrap();
        assert_eq!(c.tags.iter().map(|t| t.documents.len()).sum::<usize>(), 3);
        delete(&mut c, &db);
        c.change(&db, Change::Purge { ids: ids.clone() }).unwrap();
        assert!(Catalog::load(&db, None).unwrap().tags.is_empty());
        assert_eq!(list(&db).unwrap().len(), 2);
        recovery::apply(
            &mut db,
            c.version,
            vec![(A.into(), 2)],
            recovery::Action::Trash,
        )
        .unwrap();
        recovery::apply(
            &mut db,
            c.version,
            vec![(A.into(), 3), (B.into(), 2)],
            recovery::Action::Purge,
        )
        .unwrap();
        assert!(list(&db).unwrap().is_empty());
    }
    #[test]
    fn recovery_resolves_conflicts_and_skips_invalid_links() {
        let db = fixture();
        let mut c = Catalog::load(&db, None).unwrap();
        let id = c.tags[0].id.clone();
        c.change(&db, Change::Delete { id: id.clone() }).unwrap();
        c.tags[0].name = c.tags[1].name.to_uppercase();
        c.tags[0].documents = vec![
            A.into(),
            A.into(),
            B.into(),
            "missing".into(),
            "99999999-1111-2222-3333-444444444444".into(),
        ];
        let mut conflict = Catalog {
            version: c.version,
            tags: c.tags.clone(),
        };
        assert!(conflict
            .change(&db, Change::Restore { id: id.clone() })
            .is_err());
        c.change(
            &db,
            Change::Recover {
                ids: vec![id.clone()],
                name: Some("Recovered".into()),
            },
        )
        .unwrap();
        assert_eq!(c.active(&id).unwrap().documents, [A, B]);
        assert_eq!(c.active(&id).unwrap().name, "Recovered");
        assert_eq!(c.tags.len(), 2);
    }

    #[test]
    fn migrate_assign_merge_delete_restore_and_reject_conflicts() {
        let db = fixture();
        let mut c = Catalog::load(&db, Some(1)).unwrap();
        assert_eq!(c.tags.len(), 2);
        let shared = c
            .tags
            .iter()
            .find(|t| t.name == "shared")
            .unwrap()
            .id
            .clone();
        let extra = c
            .tags
            .iter()
            .find(|t| t.name == "extra")
            .unwrap()
            .id
            .clone();
        assert_eq!(c.active(&shared).unwrap().documents.len(), 2);
        assert!(list(&db)
            .unwrap()
            .iter()
            .all(|n| n.tags.is_empty() && n.text == "preserved"));
        let docs = vec![(A.into(), 1), (B.into(), 1)];
        assert!(c
            .change(
                &db,
                Change::Add {
                    documents: vec![(A.into(), 1), (B.into(), 2)],
                    ids: vec![extra.clone()]
                }
            )
            .is_err());
        assert_eq!(
            Catalog::load(&db, Some(1))
                .unwrap()
                .active(&extra)
                .unwrap()
                .documents
                .len(),
            1
        );
        c.change(
            &db,
            Change::Add {
                documents: docs.clone(),
                ids: vec![extra.clone(), shared.clone()],
            },
        )
        .unwrap();
        assert!(Catalog::load(&db, Some(1)).is_err());
        assert_eq!(c.active(&extra).unwrap().documents.len(), 2);
        c.change(
            &db,
            Change::Remove {
                documents: docs,
                ids: vec![shared.clone()],
            },
        )
        .unwrap();
        assert!(c.active(&shared).unwrap().documents.is_empty());
        c.change(
            &db,
            Change::Add {
                documents: vec![(A.into(), 1)],
                ids: vec![shared.clone()],
            },
        )
        .unwrap();
        c.change(
            &db,
            Change::Merge {
                id: extra,
                target: shared.clone(),
            },
        )
        .unwrap();
        assert_eq!(c.tags.len(), 1);
        c.change(
            &db,
            Change::Edit {
                id: shared.clone(),
                name: "Studio".into(),
                description: "private details".into(),
                color: "teal".into(),
            },
        )
        .unwrap();
        c.change(&db, Change::Delete { id: shared.clone() })
            .unwrap();
        let mut c = Catalog::load(&db, None).unwrap();
        assert!(c.active(&shared).is_err());
        assert_eq!(list(&db).unwrap().len(), 2);
        for id in [A, B] {
            assert_eq!(read(&db, id, 1).unwrap()["type"], "doc")
        }
        c.change(&db, Change::Restore { id: shared.clone() })
            .unwrap();
        assert_eq!(c.active(&shared).unwrap().documents.len(), 2);
        assert_eq!(c.active(&shared).unwrap().color, "teal");
        assert!(c
            .change(
                &db,
                Change::Create {
                    id: A.into(),
                    name: "studio".into(),
                    description: String::new(),
                    color: "rose".into()
                }
            )
            .is_err());
        assert_eq!(Catalog::load(&db, None).unwrap().tags.len(), 1);
        let payload: Vec<u8> = db
            .query_row("SELECT payload FROM tag_catalog", [], |r| r.get(0))
            .unwrap();
        assert!(!payload.windows(7).any(|s| s == b"private"));
    }
    #[test]
    fn editor_failure_rolls_back_catalog() {
        let mut db = fixture();
        let mut note = list(&db).unwrap().remove(0);
        note.tags = vec!["new".into()];
        note.revision = 99;
        assert!(write(
            &mut db,
            note,
            serde_json::json!({"type":"doc","content":[]}),
            Some(EditorTags {
                version: 1,
                additions: vec![(A.into(), "new".into())]
            })
        )
        .is_err());
        assert_eq!(Catalog::load(&db, Some(1)).unwrap().tags.len(), 2);
        for name in ["", "   ", "#", "untrimmed ", "x\ny", &"a".repeat(61)] {
            assert!(validate(name, "", "sage").is_err())
        }
        assert!(validate("Valid", "", "unknown").is_err());
    }
}
