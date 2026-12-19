pub mod retention;
use super::*;
use std::collections::HashSet;

// The envelope of the unchanged body still contains its original revision.
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Lifecycle {
    pub(super) body_revision: u32,
    archived_at: Option<i64>,
    deleted_at: Option<i64>,
    from_archive: bool,
}

#[derive(Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Action {
    Archive,
    Trash,
    Restore,
    Purge,
}

#[derive(Serialize)]
pub struct Patch {
    id: String,
    revision: u32,
    pub(super) status: Status,
    lifecycle: Lifecycle,
}
type Changes = (Vec<Patch>, Option<tags::Catalog>);

pub(super) fn summary(db: &Connection, id: &str, revision: u32) -> Result<Summary> {
    if !valid_id(id) || revision == 0 {
        return Err(ERROR);
    }
    let bytes: Vec<u8> = db
        .query_row(
            "SELECT summary FROM documents WHERE id=? AND revision=?",
            params![id, revision],
            |r| r.get(0),
        )
        .map_err(|_| CONFLICT)?;
    let n: Summary = serde_json::from_slice(&transform(&bytes, false)?).map_err(|_| ERROR)?;
    if n.id != id || n.revision != revision {
        return Err(ERROR);
    }
    Ok(n)
}

pub(super) fn apply(
    db: &mut Connection,
    version: u32,
    documents: Vec<(String, u32)>,
    action: Action,
) -> Result<Changes> {
    if documents.is_empty() || documents.len() > 48 {
        return Err(CONFLICT);
    }
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(|_| ERROR)?;
    let changes = apply_in(&tx, version, documents, action)?;
    tx.commit().map_err(|_| ERROR)?;
    Ok(changes)
}
fn apply_in(
    tx: &Connection,
    version: u32,
    documents: Vec<(String, u32)>,
    action: Action,
) -> Result<Changes> {
    let mut ids = HashSet::new();
    let mut patches = Vec::new();
    let time = tags::now()?;
    for (id, revision) in documents {
        if !ids.insert(id.clone()) {
            return Err(CONFLICT);
        }
        let mut n = summary(tx, &id, revision)?;
        let mut state = n.lifecycle.take().unwrap_or(Lifecycle {
            body_revision: revision,
            archived_at: None,
            deleted_at: None,
            from_archive: false,
        });
        use Status::*;
        n.status = match (n.status, action) {
            (Active, Action::Archive) => {
                state.archived_at = Some(time);
                Archived
            }
            (Active | Archived, Action::Trash) => {
                state.deleted_at = Some(time);
                state.from_archive = n.status == Archived;
                Trash
            }
            (Trash, Action::Restore) if state.from_archive => {
                state.deleted_at = None;
                state.from_archive = false;
                Archived
            }
            (Archived | Trash, Action::Restore) => {
                state.deleted_at = None;
                state.archived_at = None;
                Active
            }
            (Trash, Action::Purge) => {
                if tx
                    .execute(
                        "DELETE FROM documents WHERE id=? AND revision=?",
                        params![id, revision],
                    )
                    .map_err(|_| ERROR)?
                    != 1
                {
                    return Err(CONFLICT);
                }
                continue;
            }
            _ => return Err(CONFLICT),
        };
        n.revision = revision.checked_add(1).ok_or(ERROR)?;
        n.lifecycle = Some(state.clone());
        let bytes = transform(&serde_json::to_vec(&n).map_err(|_| ERROR)?, true)?;
        if tx
            .execute(
                "UPDATE documents SET revision=?,summary=? WHERE id=? AND revision=?",
                params![n.revision, bytes, id, revision],
            )
            .map_err(|_| ERROR)?
            != 1
        {
            return Err(CONFLICT);
        }
        patches.push(Patch {
            id,
            revision: n.revision,
            status: n.status,
            lifecycle: state,
        });
    }
    let catalog = if action == Action::Purge {
        Some(tags::unlink(tx, version, &ids)?)
    } else {
        None
    };
    Ok((patches, catalog))
}

#[tauri::command]
pub async fn transition_documents(
    app: tauri::AppHandle,
    version: u32,
    documents: Vec<(String, u32)>,
    action: Action,
) -> Result<Changes> {
    apply(&mut connect(app)?, version, documents, action)
}
