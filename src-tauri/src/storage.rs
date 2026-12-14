use rusqlite::{Connection, Result};
use std::path::Path;

const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/001_metadata.sql"),
    include_str!("../migrations/002_notes.sql"),
    include_str!("../migrations/003_journal.sql"),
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
