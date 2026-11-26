
CREATE TABLE catalog_imports(id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE catalog_import_rows(id TEXT PRIMARY KEY,batch_id TEXT NOT NULL REFERENCES catalog_imports(id),line_number INTEGER NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),status TEXT NOT NULL DEFAULT 'prepared',error TEXT NOT NULL DEFAULT '',response TEXT,UNIQUE(batch_id,line_number));
