CREATE TABLE commerce_intent_context(id TEXT PRIMARY KEY REFERENCES commerce_intents(id),data TEXT NOT NULL CHECK(json_valid(data)));
ALTER TABLE commerce_actions ADD COLUMN site_id TEXT NOT NULL DEFAULT '';
