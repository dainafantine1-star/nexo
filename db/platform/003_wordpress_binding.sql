CREATE TABLE wordpress_bindings(workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),site_id TEXT NOT NULL UNIQUE,site_url TEXT NOT NULL UNIQUE,connected_at TEXT NOT NULL);
