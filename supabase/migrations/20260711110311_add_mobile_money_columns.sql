/*
# Add mobile money support columns to orders

1. Modified Tables
- `orders`: Add `payment_provider` (text) to track which payment method was used
  (stripe, flutterwave_mtn, flutterwave_airtel). Add `mobile_money_ref` (text) to
  store the Flutterwave transaction reference for mobile money payments.
2. Security
- No new tables. No policy changes needed — existing order policies already cover
  these columns.
*/

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider text DEFAULT 'stripe';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mobile_money_ref text;
