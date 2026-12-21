use rusqlite::{Connection, Result};
use std::path::Path;

const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/001_metadata.sql"),
    include_str!("../migrations/002_notes.sql"),
    include_str!("../migrations/003_journal.sql"),
    include_str!("../migrations/004_calendar.sql"),
    include_str!("../migrations/005_tags.sql"),
    include_str!("../migrations/006_appearance.sql"),
    include_str!("../migrations/007_recovery.sql"),
    include_str!("../migrations/008_settings.sql"),
];

pub fn initialize(path: &Path) -> Result<()> {
    // Never initialize over an empty file or an orphaned SQLite journal.
    // Leave possible recovery evidence intact for an offline inspection.
    match path.metadata() {
        Ok(m) if m.len() == 0 => return Err(rusqlite::Error::InvalidQuery),
        Ok(_) => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            for suffix in ["-wal", "-shm", "-journal"] {
                let mut sidecar = path.as_os_str().to_owned();
                sidecar.push(suffix);
                if !matches!(Path::new(&sidecar).try_exists(), Ok(false)) {
                    return Err(rusqlite::Error::InvalidQuery);
                }
            }
        }
        Err(_) => return Err(rusqlite::Error::InvalidQuery),
    }
    migrate(&mut Connection::open(path)?)
}

fn migrate(db: &mut Connection) -> Result<()> {
    let tx = db.transaction()?;
    let version: u32 = tx.pragma_query_value(None, "user_version", |row| row.get(0))?;
    if version > MIGRATIONS.len() as u32 {
        return Err(rusqlite::Error::InvalidQuery);
    }
    for (index, sql) in MIGRATIONS.iter().enumerate().skip(version as usize) {
        tx.execute_batch(sql)?;
        if index == 4 {
            super::notes::tags::migrate(&tx).map_err(|_| rusqlite::Error::InvalidQuery)?;
        }
        let next = index as u32 + 1;
        tx.execute("INSERT INTO schema_migrations(version) VALUES (?1)", [next])?;
        tx.pragma_update(None, "user_version", next)?;
    }
    tx.commit()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn orphaned_journal_and_empty_database_block_initialization() {
        let dir = std::env::temp_dir().join(format!("cotidie-sidecar-{}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        let path = dir.join("test.db");
        let journal = dir.join("test.db-wal");
        std::fs::write(&journal, b"preserve").unwrap();
        assert!(initialize(&path).is_err() && !path.exists());
        assert_eq!(std::fs::read(&journal).unwrap(), b"preserve");
        std::fs::remove_file(journal).unwrap();
        std::fs::File::create_new(&path).unwrap();
        assert!(initialize(&path).is_err());
        assert_eq!(path.metadata().unwrap().len(), 0);
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
    #[test]
    fn unreadable_v3_summary_rolls_back_without_losing_payloads_or_preferences() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        for (i, sql) in MIGRATIONS[..3].iter().enumerate() {
            db.execute_batch(sql)?;
            db.execute(
                "INSERT INTO schema_migrations(version) VALUES (?)",
                [i as u32 + 1],
            )?;
        }
        db.execute_batch(
            "PRAGMA user_version=3; UPDATE calendar_preferences SET week_start=5;
            INSERT INTO documents VALUES ('existing',7,x'0102',x'0304');",
        )?;
        // Unreadable writing must roll back both migrations and preserve every byte.
        assert!(migrate(&mut db).is_err());
        assert!(!db.table_exists(None, "tag_catalog")?);
        assert!(db.query_row("SELECT revision=7 AND summary=x'0102' AND document=x'0304' AND week_start=5 FROM documents CROSS JOIN calendar_preferences WHERE id='existing'",[],|r| r.get::<_,bool>(0))?);
        assert_eq!(
            db.pragma_query_value(None, "user_version", |r| r.get::<_, u32>(0))?,
            3
        );
        Ok(())
    }
    #[test]
    fn upgrade_v7_retains_existing_settings_and_bytes() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        for sql in &MIGRATIONS[..7] {
            db.execute_batch(sql)?
        }
        db.execute_batch("PRAGMA user_version=7; UPDATE calendar_preferences SET week_start=6; UPDATE recovery_preferences SET days=60; INSERT INTO appearance_preferences VALUES(1,'saved'); INSERT INTO documents VALUES('test',1,x'1234',x'0102');")?;
        migrate(&mut db)?;
        migrate(&mut db)?;
        assert!(db.query_row("SELECT days=60 AND checked_at IS NULL AND settings='saved' AND week_start=6 AND summary=x'1234' AND document=x'0102' AND payload IS NULL FROM recovery_preferences,appearance_preferences,calendar_preferences,documents,personalization",[],|r|r.get::<_,bool>(0))?);
        Ok(())
    }
    #[test]
    fn upgrade_v5_preserves_preferences_and_payloads() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        for sql in &MIGRATIONS[..5] {
            db.execute_batch(sql)?;
        }
        db.execute_batch("PRAGMA user_version=5; UPDATE calendar_preferences SET week_start=4; INSERT INTO documents VALUES ('test',2,x'01',x'02');")?;
        migrate(&mut db)?;
        assert!(db.table_exists(None, "appearance_preferences")?);
        assert!(db.query_row("SELECT week_start=4 AND revision=2 AND summary=x'01' AND document=x'02' FROM documents CROSS JOIN calendar_preferences",[],|r|r.get::<_,bool>(0))?);
        Ok(())
    }
    #[test]
    fn upgrade_v6_keeps_ciphertext_and_defaults_to_indefinite_retention() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        for sql in &MIGRATIONS[..6] {
            db.execute_batch(sql)?;
        }
        db.execute_batch("PRAGMA user_version=6; INSERT INTO documents VALUES ('legacy',4,x'0102',x'0304'); INSERT INTO tag_catalog VALUES(1,7,x'0506');")?;
        migrate(&mut db)?;
        migrate(&mut db)?;
        assert!(db.query_row("SELECT days=0 AND revision=4 AND summary=x'0102' AND document=x'0304' AND version=7 AND payload=x'0506' FROM documents CROSS JOIN tag_catalog CROSS JOIN recovery_preferences",[],|r|r.get::<_,bool>(0))?);
        assert!(db
            .execute("UPDATE recovery_preferences SET days=1", [])
            .is_err());
        Ok(())
    }
    #[test]
    fn failed_upgrade_rolls_back() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        db.execute_batch(
            "CREATE TABLE notes(existing TEXT); INSERT INTO notes VALUES ('preserved');",
        )?;
        assert!(migrate(&mut db).is_err());
        assert_eq!(
            db.pragma_query_value(None, "user_version", |r| r.get::<_, u32>(0))?,
            0
        );
        assert_eq!(
            db.query_row("SELECT existing FROM notes", [], |r| r.get::<_, String>(0))?,
            "preserved"
        );
        assert!(!db.table_exists(None, "schema_migrations")?);
        Ok(())
    }
    #[test]
    fn repeatable_and_rejects_newer_schema() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        migrate(&mut db)?;
        migrate(&mut db)?;
        assert_eq!(
            db.query_row("SELECT count(*) FROM schema_migrations", [], |r| r
                .get::<_, u32>(0))?,
            MIGRATIONS.len() as u32
        );
        db.pragma_update(None, "user_version", 999)?;
        assert!(migrate(&mut db).is_err());
        Ok(())
    }
}
