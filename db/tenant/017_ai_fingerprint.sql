ALTER TABLE ai_calls ADD COLUMN input_hash TEXT;
CREATE INDEX contact_remote_identity ON records(collection,json_extract(data,'$.woocommerce_key'));
