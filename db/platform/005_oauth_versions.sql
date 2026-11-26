CREATE TABLE oauth_versions(state_hash TEXT PRIMARY KEY REFERENCES oauth_states(state_hash) ON DELETE CASCADE,version TEXT NOT NULL);
