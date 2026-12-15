use rusqlite::{Connection, Result};
use std::path::Path;

const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/001_metadata.sql"),
    include_str!("../migrations/002_notes.sql"),
    include_str!("../migrations/003_journal.sql"),
    include_str!("../migrations/004_calendar.sql"),
];

pub fn initialize(path: &Path) -> Result<()> {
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
    fn calendar_preserves_v3_payloads_and_preferences() -> Result<()> {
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
        migrate(&mut db)?;
        migrate(&mut db)?;
        assert!(db.query_row("SELECT revision=7 AND summary=x'0102' AND document=x'0304' AND week_start=5 FROM documents CROSS JOIN calendar_preferences WHERE id='existing'",[],|r| r.get::<_,bool>(0))?);
        assert_eq!(
            db.pragma_query_value(None, "user_version", |r| r.get::<_, u32>(0))?,
            MIGRATIONS.len() as u32
        );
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
