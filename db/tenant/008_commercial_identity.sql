CREATE TABLE commerce_links(site_id TEXT NOT NULL,order_id INTEGER NOT NULL,contact_id TEXT NOT NULL REFERENCES records(id),deal_id TEXT REFERENCES records(id),payment_state TEXT NOT NULL DEFAULT 'pending',before_stage TEXT,auto_updated_at TEXT,updated_at TEXT NOT NULL,PRIMARY KEY(site_id,order_id));
CREATE INDEX commerce_links_contact ON commerce_links(contact_id,site_id,order_id);
CREATE UNIQUE INDEX commerce_links_deal ON commerce_links(deal_id) WHERE deal_id IS NOT NULL;
CREATE TABLE contact_remote_fields(source_key TEXT NOT NULL,contact_id TEXT NOT NULL REFERENCES records(id),field TEXT NOT NULL,baseline TEXT NOT NULL,PRIMARY KEY(source_key,field));
CREATE TABLE contact_conflicts(id TEXT PRIMARY KEY,source_key TEXT NOT NULL,contact_id TEXT NOT NULL REFERENCES records(id),field TEXT NOT NULL,local_value TEXT NOT NULL,remote_value TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created_at TEXT NOT NULL,resolved_at TEXT);
CREATE UNIQUE INDEX pending_contact_conflict ON contact_conflicts(source_key,field,remote_value) WHERE status='pending';
CREATE TABLE user_access(user_id TEXT PRIMARY KEY REFERENCES users(id),status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),permissions TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(permissions)));
CREATE TABLE commerce_fulfillment(site_id TEXT NOT NULL,order_id INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'new',tracking TEXT NOT NULL DEFAULT '',carrier TEXT NOT NULL DEFAULT '',pickup INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL,PRIMARY KEY(site_id,order_id));
