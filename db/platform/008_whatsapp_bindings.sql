CREATE TABLE whatsapp_bindings(workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),phone_id TEXT NOT NULL UNIQUE,waba_id TEXT NOT NULL,verify_hash TEXT NOT NULL UNIQUE);
