-- 0002 hardening: append-only audit tables + immutable order money fields.
REVOKE UPDATE, DELETE, TRUNCATE ON admin_audit_log, webhook_events, download_log FROM photolab_app;

CREATE OR REPLACE FUNCTION orders_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.tax IS DISTINCT FROM OLD.tax
     OR NEW.shipping IS DISTINCT FROM OLD.shipping
     OR NEW.total IS DISTINCT FROM OLD.total THEN
    RAISE EXCEPTION 'order money/owner fields are immutable';
  END IF;
  IF OLD.payment_ref IS NOT NULL AND NEW.payment_ref IS DISTINCT FROM OLD.payment_ref THEN
    RAISE EXCEPTION 'payment_ref is immutable once set';
  END IF;
  IF OLD.status IN ('paid') AND NEW.status IN ('pending','failed') THEN
    RAISE EXCEPTION 'a paid order cannot go back to %', NEW.status;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_guard ON orders;
CREATE TRIGGER trg_orders_guard BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION orders_guard();

CREATE OR REPLACE FUNCTION order_items_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'order_items are immutable'; END $$;
DROP TRIGGER IF EXISTS trg_order_items_immutable ON order_items;
CREATE TRIGGER trg_order_items_immutable BEFORE UPDATE ON order_items FOR EACH ROW
  WHEN (OLD.photo_id IS NOT DISTINCT FROM NEW.photo_id) EXECUTE FUNCTION order_items_immutable();
