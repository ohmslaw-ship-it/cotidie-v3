use super::*;

// Walk supported block containers without touching media payloads or mark attributes.
pub(super) fn filenames(doc: &Value) -> Result<Vec<String>> {
    if doc["type"] != "doc" {
        return Err(ERROR);
    }
    fn collect(node: &Value, out: &mut Vec<String>) -> Result<()> {
        match node["type"].as_str() {
            Some("media") => out.push(node["attrs"]["name"].as_str().ok_or(ERROR)?.to_owned()),
            Some(
                "doc" | "blockquote" | "listItem" | "taskItem" | "bulletList" | "orderedList"
                | "taskList",
            ) => {
                for child in node["content"].as_array().ok_or(ERROR)? {
                    collect(child, out)?;
                }
            }
            _ => {}
        }
        Ok(())
    }
    let mut out = vec![];
    collect(doc, &mut out)?;
    Ok(out)
}

#[tauri::command]
pub async fn attachment_names(
    app: tauri::AppHandle,
    documents: Vec<(String, u32)>,
) -> Result<Vec<Option<Vec<String>>>> {
    if documents.len() > 32 {
        return Err(ERROR);
    }
    let db = connect(app)?;
    Ok(documents
        .into_iter()
        .map(|(id, revision)| {
            read(&db, &id, revision)
                .and_then(|doc| filenames(&doc))
                .ok()
        })
        .collect())
}

// The session checked membership in its catalog. Confirm that snapshot is current.
#[tauri::command]
pub async fn check_target(
    app: tauri::AppHandle,
    version: u32,
    document: Option<(String, u32, bool)>,
) -> Result<()> {
    let mut db = connect(app)?;
    let tx = db.transaction().map_err(|_| ERROR)?;
    if !tx
        .query_row("SELECT version=? FROM tag_catalog", [version], |r| {
            r.get::<_, bool>(0)
        })
        .map_err(storage_error)?
    {
        return Err(CONFLICT);
    }
    if let Some((id, rev, archived)) = document {
        let n = recovery::summary(&tx, &id, rev)?;
        if n.status
            != if archived {
                Status::Archived
            } else {
                Status::Active
            }
        {
            return Err(CONFLICT);
        }
    }
    Ok(())
}

#[test]
#[ignore = "explicit synthetic DPAPI performance check"]
fn encrypted_search_batch() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch(include_str!("../../migrations/002_notes.sql"))
        .unwrap();
    db.execute_batch(include_str!("../../migrations/003_journal.sql"))
        .unwrap();
    let text = "A quiet morning at the café. ".repeat(32);
    let doc = serde_json::json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":text}]},{"type":"media","attrs":{"name":"report.txt","src":"data:application/octet-stream;base64,QQ=="}}]});
    for i in 0..1000 {
        let n:Summary=serde_json::from_value(serde_json::json!({"id":format!("{i:08}-0000-0000-0000-000000000001"),"status":"active","created":1,"modified":2,"revision":0,"title":"Sample","text":text,"tags":[],"favorite":false,"notebook":"","folder":""})).unwrap();
        save(&db, n, doc.clone()).unwrap();
    }
    let start = std::time::Instant::now();
    let all = list(&db).unwrap();
    let startup = start.elapsed();
    let start = std::time::Instant::now();
    for n in &all {
        let body = read(&db, &n.id, n.revision).unwrap();
        assert_eq!(filenames(&body).unwrap().len(), 1);
    }
    println!(
        "1000 summaries {startup:?}, 1000 attachment reads {:?}",
        start.elapsed()
    );
}

#[test]
fn attachment_metadata_only() {
    let doc = serde_json::json!({"type":"doc","content":[{"type":"media","attrs":{"name":"Café.pdf","src":"binary"}},{"type":"unknown","attrs":{"name":"ignore"}}]});
    assert_eq!(filenames(&doc).unwrap(), vec!["Café.pdf"]);
    assert!(filenames(&serde_json::json!({"type":"doc","content":[{"type":"media"}]})).is_err());
}
