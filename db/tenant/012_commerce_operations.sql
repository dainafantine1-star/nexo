ALTER TABLE commerce_actions ADD COLUMN resource TEXT;
CREATE INDEX commerce_operation_resource ON commerce_actions(resource,status);
