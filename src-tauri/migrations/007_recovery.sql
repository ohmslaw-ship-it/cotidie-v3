-- Lifecycle timestamps and body revision remain inside DPAPI summaries.
-- No inference of deletion times, no change to existing ciphertext.
CREATE TABLE recovery_preferences (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 days INTEGER NOT NULL CHECK(days IN (0,30,60,90))
) STRICT;
INSERT INTO recovery_preferences VALUES (1,0);
