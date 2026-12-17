-- One optional non-personal preference record. Absence uses application defaults.
CREATE TABLE appearance_preferences (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 settings TEXT NOT NULL CHECK(length(settings) <= 512)
) STRICT;
