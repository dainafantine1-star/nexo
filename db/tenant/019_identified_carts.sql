CREATE TABLE commerce_carts(site_id TEXT NOT NULL,customer_id INTEGER NOT NULL,contact_id TEXT NOT NULL REFERENCES records(id),cart_hash TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),updated_at TEXT NOT NULL,PRIMARY KEY(site_id,customer_id));
CREATE INDEX cart_contact ON commerce_carts(contact_id);
