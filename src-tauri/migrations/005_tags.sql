-- Keep names, metadata and association graph inside a single protected payload.
CREATE TABLE tag_catalog (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 version INTEGER NOT NULL CHECK(version >= 0),
 payload BLOB NOT NULL
) STRICT;
