\set ON_ERROR_STOP on

BEGIN;

CREATE SCHEMA IF NOT EXISTS northstar;
CREATE TABLE IF NOT EXISTS northstar.orders (
    id text PRIMARY KEY,
    order_date date NOT NULL,
    account text NOT NULL,
    region text NOT NULL,
    channel text NOT NULL,
    status text NOT NULL CHECK (status IN ('Paid', 'Pending', 'Refunded')),
    amount_cents integer NOT NULL CHECK (amount_cents >= 0)
);
CREATE INDEX IF NOT EXISTS orders_date_id_idx ON northstar.orders (order_date DESC, id DESC);

INSERT INTO northstar.orders
SELECT 'NS-' || (10000 + m * 40 + n), make_date(2026, m + 1, n + 1),
       (ARRAY['Aster Studio','Fieldwork Co.','Atlas Goods','Juniper Home','Forma Supply','Arbor Works','Solstice Lab','Mosaic Design'])[(m * 3 + n) % 8 + 1],
       (ARRAY['Americas','Europe','Asia Pacific'])[(n / 3 + m) % 3 + 1],
       (ARRAY['Direct','Marketplace','Partner'])[(n * 2 + m) % 3 + 1],
       CASE WHEN (n + m * 3) % 13 = 0 THEN 'Refunded'
            WHEN (n + m) % 6 = 0 THEN 'Pending' ELSE 'Paid' END,
       9500 + (m * 8911 + n * 8287) % 41000 + (m * 1691 + n * 211) % 9000
FROM generate_series(0, 5) AS month(m)
CROSS JOIN LATERAL generate_series(0, 13 + m * 3) AS orders(n)
ON CONFLICT (id) DO NOTHING;

COMMIT;
