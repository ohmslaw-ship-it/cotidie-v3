use rusqlite::{Connection, Result};
use std::path::Path;

const MIGRATIONS: &[&str] = &[include_str!("../migrations/001_metadata.sql")];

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
