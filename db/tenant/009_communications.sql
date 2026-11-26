
CREATE TABLE whatsapp_identities(provider_key TEXT PRIMARY KEY,contact_id TEXT NOT NULL REFERENCES records(id),phone TEXT,bsuid TEXT,last_inbound_at TEXT NOT NULL);
CREATE INDEX whatsapp_contact ON whatsapp_identities(contact_id);
CREATE TABLE communication_preferences(contact_id TEXT PRIMARY KEY REFERENCES records(id),opted_in INTEGER NOT NULL DEFAULT 0,source TEXT NOT NULL DEFAULT '',changed_at TEXT NOT NULL);
CREATE TABLE whatsapp_inbox(provider_id TEXT PRIMARY KEY,payload_hash TEXT NOT NULL,message_id TEXT NOT NULL,received_at TEXT NOT NULL);
CREATE TABLE whatsapp_outbox(id TEXT PRIMARY KEY,contact_id TEXT NOT NULL REFERENCES records(id),conversation_id TEXT NOT NULL REFERENCES records(id),message_id TEXT NOT NULL REFERENCES records(id),payload TEXT NOT NULL CHECK(json_valid(payload)),state TEXT NOT NULL DEFAULT 'queued',provider_id TEXT UNIQUE,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL,reason TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX whatsapp_due ON whatsapp_outbox(state,next_at);
CREATE TABLE whatsapp_status_events(event_key TEXT PRIMARY KEY,provider_id TEXT NOT NULL,state TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE whatsapp_media(id TEXT PRIMARY KEY,mime TEXT NOT NULL,created_at TEXT NOT NULL);
