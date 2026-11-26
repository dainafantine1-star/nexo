CREATE TABLE booking_links(id TEXT PRIMARY KEY, appointment_id TEXT NOT NULL UNIQUE REFERENCES records(id), token_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);
