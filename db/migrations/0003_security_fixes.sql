-- 0003: fixes from the security review + starter categories.

-- The app never deletes orders/order lines or edits order lines after creation.
REVOKE DELETE ON orders, order_items FROM photolab_app;
REVOKE UPDATE ON order_items FROM photolab_app;

-- Orders: lock every money/payment field once written; `paid` is reachable only from `pending`.
CREATE OR REPLACE FUNCTION orders_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.tax IS DISTINCT FROM OLD.tax
     OR NEW.shipping IS DISTINCT FROM OLD.shipping
     OR NEW.total IS DISTINCT FROM OLD.total
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.charged_amount IS DISTINCT FROM OLD.charged_amount
     OR NEW.charged_currency IS DISTINCT FROM OLD.charged_currency
     OR NEW.exchange_rate IS DISTINCT FROM OLD.exchange_rate
     OR NEW.payment_provider IS DISTINCT FROM OLD.payment_provider THEN
    RAISE EXCEPTION 'order money/owner fields are immutable';
  END IF;
  IF OLD.payment_ref IS NOT NULL AND NEW.payment_ref IS DISTINCT FROM OLD.payment_ref THEN
    RAISE EXCEPTION 'payment_ref is immutable once set';
  END IF;
  IF OLD.provider_txn_id IS NOT NULL AND NEW.provider_txn_id IS DISTINCT FROM OLD.provider_txn_id THEN
    RAISE EXCEPTION 'provider_txn_id is immutable once set';
  END IF;
  IF OLD.paid_at IS NOT NULL AND NEW.paid_at IS DISTINCT FROM OLD.paid_at THEN
    RAISE EXCEPTION 'paid_at is immutable once set';
  END IF;
  IF NEW.status = 'paid' AND OLD.status <> 'paid' AND OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'an order can only become paid from pending (was %)', OLD.status;
  END IF;
  IF OLD.status = 'paid' AND NEW.status IN ('pending','failed') THEN
    RAISE EXCEPTION 'a paid order cannot go back to %', NEW.status;
  END IF;
  RETURN NEW;
END $$;

-- Order lines are frozen. The only allowed change is the foreign key nulling photo_id when a photo is deleted.
CREATE OR REPLACE FUNCTION order_items_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.photo_id IS NULL AND (to_jsonb(NEW) - 'photo_id') = (to_jsonb(OLD) - 'photo_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'order_items are immutable';
END $$;
DROP TRIGGER IF EXISTS trg_order_items_immutable ON order_items;
CREATE TRIGGER trg_order_items_immutable BEFORE UPDATE ON order_items FOR EACH ROW EXECUTE FUNCTION order_items_immutable();

-- Starter categories so the admin upload form works on day one (admins can add more).
INSERT INTO categories (slug, name, sort_order) VALUES
  ('landscape','Landscape',1), ('wildlife','Wildlife',2), ('portrait','Portrait',3), ('street','Street',4),
  ('architecture','Architecture',5), ('culture','Culture & People',6), ('aerial','Aerial',7), ('abstract','Abstract',8)
ON CONFLICT (slug) DO NOTHING;
