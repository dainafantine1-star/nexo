
CREATE TABLE ai_calls(id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,route TEXT NOT NULL,model TEXT NOT NULL,key_fingerprint TEXT NOT NULL,day_key TEXT NOT NULL,month_key TEXT NOT NULL,state TEXT NOT NULL,reserve_micros INTEGER NOT NULL DEFAULT 0,cost_micros INTEGER,raw_cost TEXT,generation_id TEXT,prompt_tokens INTEGER,completion_tokens INTEGER,response TEXT,created_at TEXT NOT NULL);
CREATE INDEX ai_period ON ai_calls(month_key,state);
CREATE TABLE ai_attendance_jobs(id TEXT PRIMARY KEY,inbound_id TEXT NOT NULL UNIQUE,conversation_id TEXT NOT NULL,message_id TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',reason TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL);
