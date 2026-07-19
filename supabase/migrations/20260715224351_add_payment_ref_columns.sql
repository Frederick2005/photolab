/*
# Add payment reference columns to orders table

## Summary
Adds columns needed by the Flutterwave webhook and mobile money edge function
to track payment references and provider information.

## New Columns on `orders`
- `mobile_money_ref` (text) — Flutterwave transaction reference (tx_ref),
  used by the webhook to find and update the order status.
- `payment_provider` (text) — Which payment provider/method was used
  (e.g. 'flutterwave_mtn', 'flutterwave_airtel').

## Security
No RLS policy changes — these columns are only written by the service role
(edge functions), not by the anon-key client.
*/

DO $$ BEGIN
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS mobile_money_ref text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS orders_mobile_money_ref ON orders (mobile_money_ref);
CREATE INDEX IF NOT EXISTS orders_status ON orders (status);
