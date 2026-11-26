CREATE TABLE actor_access(actor_id TEXT PRIMARY KEY REFERENCES agency_users(id),status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')));
