CREATE TABLE original_bindings(workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id), base_url TEXT NOT NULL UNIQUE, token_hash TEXT NOT NULL UNIQUE, organization_id TEXT NOT NULL);
