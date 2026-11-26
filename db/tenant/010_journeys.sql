
ALTER TABLE whatsapp_outbox ADD COLUMN actor_id TEXT NOT NULL DEFAULT '';
CREATE TABLE business_events(event_key TEXT PRIMARY KEY,kind TEXT NOT NULL,contact_id TEXT NOT NULL REFERENCES records(id),payload TEXT NOT NULL CHECK(json_valid(payload)),occurred_at TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE journeys(id TEXT PRIMARY KEY,name TEXT NOT NULL,trigger_kind TEXT NOT NULL,delay_seconds INTEGER NOT NULL,template TEXT NOT NULL CHECK(json_valid(template)),conditions TEXT NOT NULL CHECK(json_valid(conditions)),enabled INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1,actor_id TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE journey_jobs(id TEXT PRIMARY KEY,journey_id TEXT NOT NULL REFERENCES journeys(id),journey_version INTEGER NOT NULL,event_key TEXT NOT NULL REFERENCES business_events(event_key),contact_id TEXT NOT NULL REFERENCES records(id),due_at INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'scheduled',reason TEXT NOT NULL DEFAULT '',activity_cursor INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,UNIQUE(journey_id,journey_version,event_key));
CREATE INDEX journey_due ON journey_jobs(state,due_at);
CREATE TABLE event_dispatch(event_key TEXT PRIMARY KEY REFERENCES business_events(event_key),created_at TEXT NOT NULL);
CREATE TABLE stock_movements(id TEXT PRIMARY KEY,site_id TEXT NOT NULL,product_id INTEGER NOT NULL,before_quantity INTEGER,after_quantity INTEGER,source TEXT NOT NULL,created_at TEXT NOT NULL);
