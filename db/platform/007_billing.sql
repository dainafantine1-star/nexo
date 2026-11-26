
CREATE TABLE service_subscriptions(workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),customer_id TEXT NOT NULL UNIQUE,subscription_id TEXT UNIQUE,state TEXT NOT NULL DEFAULT 'incomplete',checkout_id TEXT,last_event_at INTEGER NOT NULL DEFAULT 0);
CREATE TABLE service_invoices(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),subscription_id TEXT,amount_cents INTEGER NOT NULL,currency TEXT NOT NULL,state TEXT NOT NULL,due_at TEXT,paid_at TEXT,url TEXT);
CREATE TABLE service_receipts(invoice_id TEXT PRIMARY KEY REFERENCES service_invoices(id),workspace_id TEXT NOT NULL,amount_cents INTEGER NOT NULL,currency TEXT NOT NULL,paid_at TEXT NOT NULL,rule_id TEXT REFERENCES participation_rules(id),platform_cents INTEGER,agency_cents INTEGER,created_at TEXT NOT NULL);
CREATE TABLE provider_events(provider TEXT NOT NULL,event_id TEXT NOT NULL,payload_hash TEXT NOT NULL,received_at TEXT NOT NULL,PRIMARY KEY(provider,event_id));
CREATE TABLE billing_operations(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,actor_id TEXT NOT NULL,fingerprint TEXT NOT NULL,status TEXT NOT NULL,response TEXT,created_at TEXT NOT NULL);
