-- Money is stored in cents (whole numbers), because decimals cause rounding mistakes.
CREATE TABLE products (
  id          SERIAL PRIMARY KEY,
  name        TEXT    NOT NULL UNIQUE,
  description TEXT    NOT NULL,
  category    TEXT    NOT NULL,
  emoji       TEXT    NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  stock       INTEGER NOT NULL CHECK (stock >= 0)
);

-- Order ids are random UUIDs, so nobody can guess someone else's order by counting up.
CREATE TABLE orders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name    TEXT    NOT NULL,
  customer_email   TEXT    NOT NULL,
  shipping_address TEXT    NOT NULL,
  total_cents      INTEGER NOT NULL CHECK (total_cents > 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- unit_price_cents is copied from the product: old orders keep the price that was paid.
CREATE TABLE order_items (
  order_id         UUID    NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INTEGER NOT NULL REFERENCES products(id),
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents > 0),
  PRIMARY KEY (order_id, product_id)
);
