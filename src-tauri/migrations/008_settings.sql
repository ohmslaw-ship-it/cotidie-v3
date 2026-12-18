-- DPAPI-protected preferences and reminder watermark. Never change existing bodies.
CREATE TABLE personalization (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 payload BLOB,
 reminder BLOB
) STRICT;
INSERT INTO personalization(singleton) VALUES(1);
ALTER TABLE recovery_preferences ADD COLUMN checked_at INTEGER;
