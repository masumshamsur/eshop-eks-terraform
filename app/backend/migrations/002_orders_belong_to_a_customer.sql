-- The ID of the customer who placed the order (from the login token). Orders from before
-- the login existed have no owner, so the column may be empty. Nobody can open those.
ALTER TABLE orders ADD COLUMN user_id TEXT;

-- Makes "all orders of this customer, newest first" fast.
CREATE INDEX orders_by_customer ON orders (user_id, created_at DESC);
