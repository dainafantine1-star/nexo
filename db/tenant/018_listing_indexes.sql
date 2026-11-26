CREATE INDEX records_contact ON records(collection,archived,json_extract(data,'$.contact_id'),created_at DESC,id DESC);
CREATE INDEX records_status ON records(collection,archived,json_extract(data,'$.status'));
CREATE INDEX commerce_status ON commerce_records(kind,json_extract(data,'$.status'),remote_id DESC);
CREATE INDEX commerce_contact_orders ON commerce_links(contact_id,order_id DESC);
