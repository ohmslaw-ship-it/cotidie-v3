use super::*;
const DAY: i64 = 86_400_000;
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    days: u8,
    expected: u8,
    confirmed: bool,
    typed: bool,
    version: u32,
    documents: Vec<(String, u32, i64)>,
}
fn clean(db: &mut Connection, request: Request, now: i64) -> Result<Option<tags::Catalog>> {
    let Request {
        days,
        expected,
        confirmed,
        typed,
        version,
        documents,
    } = request;
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(|_| ERROR)?;
    let (policy, checked): (u8, Option<i64>) = tx
        .query_row(
            "SELECT days,checked_at FROM recovery_preferences WHERE singleton=1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| ERROR)?;
    if policy != expected {
        return Err(CONFLICT);
    }
    if days == 0 && confirmed {
        tx.execute("UPDATE recovery_preferences SET days=0,checked_at=NULL", [])
            .map_err(|_| ERROR)?;
        tx.commit().map_err(|_| ERROR)?;
        return Ok(None);
    }
    if !matches!(days, 30 | 60 | 90) || now <= 90 * DAY {
        return Err(CONFLICT);
    }
    if !confirmed
        && (days != policy || !checked.is_some_and(|t| t > 0 && t <= now && now - t <= 7 * DAY))
    {
        return Err("Cleanup paused. Review the clock and confirm retention again.");
    }
    let cutoff = now - i64::from(days) * DAY;
    // Compare the complete preview with freshly unlocked records under the write lock.
    let mut trash = 0;
    let mut eligible = HashSet::new();
    for n in list(&tx)? {
        if n.status != Status::Trash {
            continue;
        }
        trash += 1;
        if let Some(t) = n
            .lifecycle
            .and_then(|l| l.deleted_at)
            .filter(|t| *t > 0 && *t <= cutoff)
        {
            eligible.insert((n.id, n.revision, t));
        }
    }
    if documents.len() != eligible.len() || documents.iter().any(|n| !eligible.remove(n)) {
        return Err(CONFLICT);
    }
    if confirmed
        && !documents.is_empty()
        && (documents.len() >= 10 || documents.len() == trash)
        && !typed
    {
        return Err(CONFLICT);
    }
    let catalog = if documents.is_empty() {
        None
    } else {
        apply_in(
            &tx,
            version,
            documents
                .into_iter()
                .map(|(id, rev, _)| (id, rev))
                .collect(),
            Action::Purge,
        )?
        .1
    };
    tx.execute(
        "UPDATE recovery_preferences SET days=?,checked_at=?",
        params![days, now],
    )
    .map_err(|_| ERROR)?;
    tx.commit().map_err(|_| ERROR)?;
    Ok(catalog)
}
#[tauri::command]
pub async fn retention(app: tauri::AppHandle, request: Request) -> Result<Option<tags::Catalog>> {
    clean(&mut connect(app)?, request, tags::now()?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tags::tests::{fixture, A, B};
    fn setup() -> (Connection, i64) {
        let mut db = fixture();
        db.execute_batch(include_str!("../../../migrations/007_recovery.sql"))
            .unwrap();
        db.execute_batch(include_str!("../../../migrations/008_settings.sql"))
            .unwrap();
        apply(&mut db, 1, vec![(A.into(), 1)], Action::Trash).unwrap();
        let time = summary(&db, A, 2)
            .unwrap()
            .lifecycle
            .unwrap()
            .deleted_at
            .unwrap();
        (db, time)
    }
    fn request(days: u8, expected: u8, confirmed: bool, time: Option<i64>) -> Request {
        Request {
            days,
            expected,
            confirmed,
            typed: true,
            version: 1,
            documents: time.into_iter().map(|t| (A.into(), 2, t)).collect(),
        }
    }
    #[test]
    fn consent_and_exact_impact_required_and_catalog_conflicts_rollback() {
        let (mut db, t) = setup();
        let now = t + 30 * DAY;
        let candidate = || request(30, 0, true, Some(t));
        assert!(clean(&mut db, request(30, 0, false, Some(t)), now).is_err());
        assert!(clean(&mut db, request(30, 0, true, None), now).is_err());
        assert!(clean(&mut db, request(30, 0, true, Some(t - 1)), now).is_err());
        assert!(clean(
            &mut db,
            Request {
                typed: false,
                ..candidate()
            },
            now
        )
        .is_err());
        assert!(clean(
            &mut db,
            Request {
                version: 8,
                ..candidate()
            },
            now
        )
        .is_err());
        assert!(clean(
            &mut db,
            Request {
                documents: vec![(A.into(), 1, t)],
                ..candidate()
            },
            now
        )
        .is_err());
        assert_eq!(list(&db).unwrap().len(), 2);
        let catalog = clean(&mut db, candidate(), now).unwrap();
        assert!(catalog.is_some());
        assert_eq!(summary(&db, B, 1).unwrap().status, Status::Active);
        assert!(clean(&mut db, candidate(), now).is_err());
    }
    #[test]
    fn scheduled_cleanup_checks_clock_policy_reset_and_archive() {
        let (mut db, t) = setup();
        apply(&mut db, 1, vec![(B.into(), 1)], Action::Archive).unwrap();
        let now = t + 30 * DAY;
        clean(&mut db, request(60, 0, true, None), now - DAY).unwrap();
        clean(&mut db, request(30, 60, true, None), now - DAY).unwrap();
        assert!(clean(&mut db, request(0, 60, true, None), now).is_err());
        let pending = || request(30, 30, false, Some(t));
        assert!(clean(&mut db, pending(), now - 2 * DAY).is_err());
        assert!(clean(&mut db, pending(), now + 10 * DAY).is_err());
        clean(&mut db, request(0, 30, true, None), now).unwrap();
        assert!(clean(&mut db, pending(), now).is_err());
        assert_eq!(list(&db).unwrap().len(), 2);
        clean(&mut db, request(30, 0, true, None), now - 1).unwrap();
        clean(&mut db, pending(), now).unwrap();
        assert!(clean(&mut db, pending(), now).is_err());
        assert_eq!(summary(&db, B, 2).unwrap().status, Status::Archived);
    }
    #[test]
    fn missing_and_future_dates_never_qualify() {
        let (mut db, t) = setup();
        clean(&mut db, request(30, 0, true, None), t - 1).unwrap();
        let mut n = summary(&db, A, 2).unwrap();
        n.lifecycle = None;
        db.execute(
            "UPDATE documents SET summary=? WHERE id=?",
            params![
                transform(&serde_json::to_vec(&n).unwrap(), true).unwrap(),
                A
            ],
        )
        .unwrap();
        clean(&mut db, request(30, 30, true, None), t + 100 * DAY).unwrap();
        assert_eq!(summary(&db, A, 2).unwrap().status, Status::Trash);
    }
}
