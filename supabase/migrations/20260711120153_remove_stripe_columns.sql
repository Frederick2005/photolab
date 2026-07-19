/*
# Remove Stripe-specific column and update defaults

1. Modified Tables
- `orders`: Change `payment_provider` default from 'stripe' to 'flutterwave_mtn'
  since we now only support Flutterwave mobile money (MTN and Airtel).
- `orders`: Drop the `stripe_payment_intent` column as it is no longer used.
2. Security
- No policy changes.
*/

ALTER TABLE orders ALTER COLUMN payment_provider SET DEFAULT 'flutterwave_mtn';

ALTER TABLE orders DROP COLUMN IF EXISTS stripe_payment_intent;
