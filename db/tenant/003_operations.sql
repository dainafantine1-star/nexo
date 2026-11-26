CREATE TABLE assistant_actions(
 id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)),
 status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')), created_at TEXT NOT NULL,
 expires_at INTEGER NOT NULL, result TEXT CHECK(result IS NULL OR json_valid(result))
);
CREATE INDEX actions_actor ON assistant_actions(actor_id,status);
CREATE TABLE followups(
 id TEXT PRIMARY KEY, contact_id TEXT NOT NULL REFERENCES records(id), title TEXT NOT NULL,
 due_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('scheduled','completed','stopped')),
 created_at TEXT NOT NULL, actor_id TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', task_id TEXT
);
CREATE INDEX followups_due ON followups(status,due_at);
CREATE TABLE contact_activity(
 id TEXT PRIMARY KEY, contact_id TEXT NOT NULL REFERENCES records(id), kind TEXT NOT NULL CHECK(kind IN ('reply','purchase','won')),
 note TEXT NOT NULL, actor_id TEXT NOT NULL, created_at TEXT NOT NULL
);
