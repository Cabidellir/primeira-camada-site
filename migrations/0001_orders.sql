CREATE TABLE IF NOT EXISTS orders (
  request_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('new', 'imported', 'archived')),
  payload_hash TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
