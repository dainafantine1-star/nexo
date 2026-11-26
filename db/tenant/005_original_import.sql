CREATE TABLE original_contacts(original_id TEXT PRIMARY KEY, record_id TEXT NOT NULL UNIQUE REFERENCES records(id), remote_hash TEXT NOT NULL, local_hash TEXT NOT NULL);
CREATE TABLE import_batches(id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)), expires_at INTEGER NOT NULL, result TEXT CHECK(result IS NULL OR json_valid(result)));
