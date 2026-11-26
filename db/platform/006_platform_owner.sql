
CREATE TABLE platform_users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active');
CREATE TABLE platform_sessions(token_hash TEXT PRIMARY KEY,actor_id TEXT NOT NULL REFERENCES platform_users(id),csrf TEXT NOT NULL,expires_at INTEGER NOT NULL,mfa_verified INTEGER NOT NULL DEFAULT 0);
CREATE TABLE platform_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL CHECK(json_valid(value)));
CREATE TABLE auth_factors(actor_id TEXT PRIMARY KEY,secret TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,last_counter INTEGER NOT NULL DEFAULT -1);
CREATE TABLE platform_audit(id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,action TEXT NOT NULL,record_id TEXT,created_at TEXT NOT NULL);
CREATE TRIGGER platform_audit_no_update BEFORE UPDATE ON platform_audit BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER platform_audit_no_delete BEFORE DELETE ON platform_audit BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TABLE plans(id TEXT PRIMARY KEY,name TEXT NOT NULL,price_cents INTEGER NOT NULL CHECK(price_cents>=0),currency TEXT NOT NULL,limits TEXT NOT NULL CHECK(json_valid(limits)),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE workspace_contracts(workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),plan_id TEXT REFERENCES plans(id),fee_cents INTEGER NOT NULL DEFAULT 0,currency TEXT NOT NULL DEFAULT 'BRL',cost_cents INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'unconfigured',features TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(features)),updated_at TEXT NOT NULL);
CREATE TABLE participation_rules(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),effective_from TEXT NOT NULL,platform_bps INTEGER NOT NULL CHECK(platform_bps BETWEEN 0 AND 10000),agency_bps INTEGER NOT NULL CHECK(agency_bps BETWEEN 0 AND 10000),created_at TEXT NOT NULL,CHECK(platform_bps+agency_bps=10000),UNIQUE(workspace_id,effective_from));
CREATE TABLE support_grants(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),platform_actor TEXT NOT NULL REFERENCES platform_users(id),purpose TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'requested',expires_at INTEGER NOT NULL,approved_by TEXT,created_at TEXT NOT NULL);
CREATE TABLE auth_tokens(token_hash TEXT PRIMARY KEY,actor_id TEXT NOT NULL,role TEXT NOT NULL,workspace_id TEXT,purpose TEXT NOT NULL,expires_at INTEGER NOT NULL,used_at TEXT);
