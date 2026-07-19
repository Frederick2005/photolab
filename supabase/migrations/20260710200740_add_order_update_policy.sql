/*
# Add update policy for orders

1. Security Changes
- Add UPDATE policy on `orders` so authenticated users can update their own orders
  (needed for status updates after Stripe payment).
- Add INSERT policy on `order_items` scoped through the parent order's owner.
*/

DROP POLICY IF EXISTS "orders_update" ON orders;
CREATE POLICY "orders_update"
ON orders FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "order_items_insert" ON order_items;
CREATE POLICY "order_items_insert"
ON order_items FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM orders
    WHERE orders.id = order_items.order_id
    AND orders.user_id = auth.uid()
  )
);
