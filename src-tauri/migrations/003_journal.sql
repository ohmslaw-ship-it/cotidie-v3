-- Preserve every v2 ciphertext and revision. Document type lives in the protected summary.
ALTER TABLE notes RENAME TO documents;
CREATE TABLE calendar_preferences (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 week_start INTEGER NOT NULL CHECK(week_start BETWEEN 0 AND 6),
 prompt_day TEXT NOT NULL,
 prompt_index INTEGER NOT NULL
) STRICT;
INSERT INTO calendar_preferences VALUES(1,1,'',0);
