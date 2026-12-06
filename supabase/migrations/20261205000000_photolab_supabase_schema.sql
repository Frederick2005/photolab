-- Oscar's PhotoHub - Supabase schema (v1)
--
-- ALREADY APPLIED to the Supabase project "photolab" (bjnbvjalrdfhytmwpzqw). Kept here so the schema is
-- reproducible (new project, staging copy, disaster recovery).
--
-- Access model: the browser never queries these tables. The Cloudflare Worker API connects as the
-- restricted role `photolab_app`; the browser only talks to Supabase Auth. The Supabase browser roles
-- (anon, authenticated) get NO table privileges, and RLS is enabled everywhere as a second barrier.
-- Users live in Supabase Auth (auth.users). Admin = public.profiles.role = 'admin'.

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 0. Remove the earlier browser-direct schema (it was empty: 0 rows, 0 users). No-op on a fresh project.
DROP TABLE IF EXISTS
  public.download_log, public.cart_items, public.order_items, public.orders, public.reviews,
  public.wishlist_items, public.photo_collections, public.photo_categories, public.photos,
  public.collections, public.categories, public.frames, public.print_sizes, public.journal_posts,
  public.newsletter_subscribers, public.contact_submissions, public.profiles
  CASCADE;
DROP FUNCTION IF EXISTS public.cancel_own_pending_order CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user CASCADE;
DROP FUNCTION IF EXISTS public.is_admin CASCADE;

-- 1. Restricted application role (set its password separately in the SQL editor; it is not stored here).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'photolab_app') THEN
    CREATE ROLE photolab_app LOGIN;
  END IF;
END $$;
ALTER ROLE photolab_app SET statement_timeout = '15s';
ALTER ROLE photolab_app SET idle_in_transaction_session_timeout = '15s';

-- 2. Helpers
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

-- 3. Profiles (role + banned flag live here; filled automatically when someone signs up)
CREATE TABLE public.profiles (
  id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      text,
  name       text,
  role       text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  banned     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX profiles_email_idx ON public.profiles (lower(email));

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name)
  VALUES (NEW.id, NEW.email, coalesce(NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.sync_user_email() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.profiles SET email = NEW.email WHERE id = NEW.id;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user(), public.sync_user_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE TRIGGER on_auth_user_email_changed AFTER UPDATE OF email ON auth.users
  FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email) EXECUTE FUNCTION public.sync_user_email();

-- 4. Catalog
CREATE TABLE public.photos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 200),
  title          text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description    text,
  photographer   text NOT NULL DEFAULT 'Oscar',
  image_url      text NOT NULL,
  thumb_url      text,
  medium_url     text,
  watermark_url  text,
  -- Private full-resolution original in R2. NEVER exposed to clients.
  original_key   text,
  width          integer CHECK (width > 0),
  height         integer CHECK (height > 0),
  orientation    text CHECK (orientation IN ('landscape','portrait','square')),
  dominant_color text,
  camera         text,
  lens           text,
  iso            integer,
  shutter_speed  text,
  aperture       text,
  focal_length   text,
  taken_at       date,
  location       text,
  country        text,
  latitude       numeric(9,6) CHECK (latitude  BETWEEN -90  AND 90),
  longitude      numeric(9,6) CHECK (longitude BETWEEN -180 AND 180),
  price_digital  numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_digital >= 0),
  price_print    numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_print   >= 0),
  is_featured    boolean NOT NULL DEFAULT false,
  is_bestseller  boolean NOT NULL DEFAULT false,
  is_limited     boolean NOT NULL DEFAULT false,
  edition_size   integer CHECK (edition_size > 0),
  edition_sold   integer NOT NULL DEFAULT 0 CHECK (edition_sold >= 0),
  print_available    boolean NOT NULL DEFAULT true,
  download_available boolean NOT NULL DEFAULT true,
  is_published   boolean NOT NULL DEFAULT true,
  alt_text       text,
  tags           text[] NOT NULL DEFAULT '{}',
  keywords       text[] NOT NULL DEFAULT '{}',
  copyright      text,
  license        text DEFAULT 'personal',
  view_count     integer NOT NULL DEFAULT 0,
  like_count     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT photos_edition_not_oversold
    CHECK (edition_size IS NULL OR edition_sold <= edition_size),
  search_text    text GENERATED ALWAYS AS (
    lower(title || ' ' || photographer || ' ' || coalesce(country, '') || ' ' || coalesce(location, ''))
  ) STORED
);

CREATE INDEX photos_created_idx     ON public.photos (created_at DESC) WHERE is_published;
CREATE INDEX photos_featured_idx    ON public.photos (created_at DESC) WHERE is_published AND is_featured;
CREATE INDEX photos_bestseller_idx  ON public.photos (view_count DESC) WHERE is_published AND is_bestseller;
CREATE INDEX photos_limited_idx     ON public.photos (created_at DESC) WHERE is_published AND is_limited;
CREATE INDEX photos_popular_idx     ON public.photos (view_count DESC) WHERE is_published;
CREATE INDEX photos_price_idx       ON public.photos (price_digital)   WHERE is_published;
CREATE INDEX photos_orientation_idx ON public.photos (orientation)     WHERE is_published;
CREATE INDEX photos_country_idx     ON public.photos (country);
CREATE INDEX photos_tags_idx        ON public.photos USING gin (tags);
CREATE INDEX photos_search_idx      ON public.photos USING gin (search_text extensions.gin_trgm_ops);

CREATE TRIGGER photos_set_updated_at
  BEFORE UPDATE OF slug, title, description, photographer, image_url, thumb_url, medium_url,
    watermark_url, original_key, price_digital, price_print, is_featured, is_bestseller,
    is_limited, edition_size, print_available, download_available, is_published,
    alt_text, tags, keywords, license
  ON public.photos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.collections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  cover_url   text,
  sort_order  integer NOT NULL DEFAULT 0,
  photo_count integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  type        text NOT NULL DEFAULT 'theme',
  description text,
  icon        text,
  cover_url   text,
  photo_count integer NOT NULL DEFAULT 0,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX categories_type_idx ON public.categories (type);

CREATE TABLE public.photo_collections (
  photo_id      uuid NOT NULL REFERENCES public.photos(id)      ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  sort_order    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (photo_id, collection_id)
);
CREATE INDEX photo_collections_collection_idx ON public.photo_collections (collection_id, sort_order);

CREATE TABLE public.photo_categories (
  photo_id    uuid NOT NULL REFERENCES public.photos(id)     ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (photo_id, category_id)
);
CREATE INDEX photo_categories_category_idx ON public.photo_categories (category_id);

CREATE OR REPLACE FUNCTION public.refresh_collection_count() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE cid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN cid := OLD.collection_id; ELSE cid := NEW.collection_id; END IF;
  UPDATE collections
     SET photo_count = (SELECT count(*) FROM photo_collections WHERE collection_id = cid)
   WHERE id = cid;
  RETURN NULL;
END $$;
CREATE TRIGGER photo_collections_count
  AFTER INSERT OR DELETE ON public.photo_collections
  FOR EACH ROW EXECUTE FUNCTION public.refresh_collection_count();

CREATE OR REPLACE FUNCTION public.refresh_category_count() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE cid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN cid := OLD.category_id; ELSE cid := NEW.category_id; END IF;
  UPDATE categories
     SET photo_count = (SELECT count(*) FROM photo_categories WHERE category_id = cid)
   WHERE id = cid;
  RETURN NULL;
END $$;
CREATE TRIGGER photo_categories_count
  AFTER INSERT OR DELETE ON public.photo_categories
  FOR EACH ROW EXECUTE FUNCTION public.refresh_category_count();

-- 5. Print / license options (prices are authoritative here, not in code)
CREATE TABLE public.frames (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  name           text NOT NULL,
  description    text,
  preview_url    text,
  price_modifier numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_modifier >= 0),
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);

CREATE TABLE public.print_sizes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label          text NOT NULL UNIQUE,
  width_cm       numeric(6,1),
  height_cm      numeric(6,1),
  width_in       numeric(6,1),
  height_in      numeric(6,1),
  price_modifier numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_modifier >= 0),
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);

CREATE TABLE public.license_options (
  slug           text PRIMARY KEY,
  name           text NOT NULL,
  description    text,
  price_modifier numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_modifier >= 0),
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);

-- 6. User data (user_id -> Supabase Auth user)
CREATE TABLE public.wishlist_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_id   uuid NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, photo_id)
);
CREATE INDEX wishlist_items_photo_idx ON public.wishlist_items (photo_id);

CREATE OR REPLACE FUNCTION public.refresh_like_count() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE pid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN pid := OLD.photo_id; ELSE pid := NEW.photo_id; END IF;
  UPDATE photos
     SET like_count = (SELECT count(*) FROM wishlist_items WHERE photo_id = pid)
   WHERE id = pid;
  RETURN NULL;
END $$;
CREATE TRIGGER wishlist_like_count
  AFTER INSERT OR DELETE ON public.wishlist_items
  FOR EACH ROW EXECUTE FUNCTION public.refresh_like_count();

CREATE TABLE public.reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id   uuid NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating     integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       text CHECK (length(body) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, photo_id)
);
CREATE INDEX reviews_photo_idx ON public.reviews (photo_id, created_at DESC);
CREATE TRIGGER reviews_set_updated_at BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Orders
CREATE TABLE public.orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status           text NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','paid','failed','cancelled','shipped','delivered','refunded')),
  currency         text NOT NULL DEFAULT 'USD',
  subtotal         numeric(10,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax              numeric(10,2) NOT NULL DEFAULT 0 CHECK (tax >= 0),
  shipping         numeric(10,2) NOT NULL DEFAULT 0 CHECK (shipping >= 0),
  total            numeric(10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  payment_provider text CHECK (payment_provider IN ('flutterwave_mtn','flutterwave_airtel')),
  payment_ref      text UNIQUE,
  provider_txn_id  text,
  charged_amount   numeric(14,2),
  charged_currency text,
  exchange_rate    numeric(12,4),
  paid_at          timestamptz,
  customer_email   text,
  customer_name    text,
  customer_phone   text,
  shipping_address jsonb,
  billing_address  jsonb,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_total_matches CHECK (total = subtotal + tax + shipping),
  CONSTRAINT orders_paid_has_timestamp CHECK (status NOT IN ('paid','shipped','delivered') OR paid_at IS NOT NULL)
);
CREATE INDEX orders_user_idx    ON public.orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx  ON public.orders (status, created_at DESC);
CREATE INDEX orders_pending_idx ON public.orders (created_at) WHERE status = 'pending';
CREATE TRIGGER orders_set_updated_at BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  photo_id     uuid REFERENCES public.photos(id)       ON DELETE SET NULL,
  frame_id     uuid REFERENCES public.frames(id)       ON DELETE SET NULL,
  size_id      uuid REFERENCES public.print_sizes(id)  ON DELETE SET NULL,
  product_type text NOT NULL CHECK (product_type IN ('digital','print')),
  license      text,
  quantity     integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 20),
  unit_price   numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  total_price  numeric(10,2) NOT NULL CHECK (total_price >= 0),
  title        text NOT NULL,
  photographer text,
  thumb_url    text,
  frame_name   text,
  size_label   text,
  CONSTRAINT order_items_total_matches CHECK (total_price = unit_price * quantity),
  CONSTRAINT order_items_digital_shape CHECK (product_type <> 'digital' OR (frame_id IS NULL AND size_id IS NULL))
);
CREATE INDEX order_items_order_idx ON public.order_items (order_id);
CREATE INDEX order_items_photo_idx ON public.order_items (photo_id);

CREATE TABLE public.download_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_address    text,
  downloaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX download_log_item_idx ON public.download_log (order_item_id);
CREATE INDEX download_log_user_idx ON public.download_log (user_id, downloaded_at DESC);

-- Orders: lock every money/payment field once written; `paid` is reachable only from `pending`.
CREATE OR REPLACE FUNCTION public.orders_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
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
CREATE TRIGGER trg_orders_guard BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_guard();

-- Order lines are frozen. The only allowed change is the FK nulling photo_id when a photo is deleted.
CREATE OR REPLACE FUNCTION public.order_items_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.photo_id IS NULL AND (to_jsonb(NEW) - 'photo_id') = (to_jsonb(OLD) - 'photo_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'order_items are immutable';
END $$;
CREATE TRIGGER trg_order_items_immutable BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.order_items_immutable();

-- 8. Content & marketing
CREATE TABLE public.journal_posts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE,
  title        text NOT NULL,
  excerpt      text,
  body         text,
  cover_url    text,
  category     text NOT NULL DEFAULT 'story',
  author       text NOT NULL DEFAULT 'Oscar',
  published    boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT journal_published_has_date CHECK (NOT published OR published_at IS NOT NULL)
);
CREATE INDEX journal_posts_published_idx ON public.journal_posts (published_at DESC) WHERE published;

CREATE TABLE public.newsletter_subscribers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254),
  unsubscribed_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX newsletter_email_uq ON public.newsletter_subscribers (lower(email));

CREATE TABLE public.contact_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (length(name) <= 200),
  email      text NOT NULL CHECK (length(email) <= 254),
  subject    text NOT NULL DEFAULT 'general',
  message    text NOT NULL CHECK (length(message) <= 5000),
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','replied','archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contact_submissions_status_idx ON public.contact_submissions (status, created_at DESC);
CREATE INDEX contact_submissions_rate_idx   ON public.contact_submissions (lower(email), created_at);

-- 9. Operations
CREATE TABLE public.webhook_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider    text NOT NULL,
  event_id    text NOT NULL,
  payload     jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, event_id)
);

CREATE TABLE public.admin_audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  text,
  details    jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_log_created_idx ON public.admin_audit_log (created_at DESC);

-- 10. Seed data
INSERT INTO public.frames (slug, name, description, price_modifier, sort_order) VALUES
  ('natural-oak',   'Natural Oak',   'Warm solid oak frame',          20, 1),
  ('matte-black',   'Matte Black',   'Minimal black wood frame',      25, 2),
  ('brushed-metal', 'Brushed Metal', 'Contemporary aluminum frame',   35, 3);

INSERT INTO public.print_sizes (label, width_cm, height_cm, width_in, height_in, price_modifier, sort_order) VALUES
  ('Small',  30,  40, 12, 16,  0, 1),
  ('Medium', 50,  70, 20, 28, 25, 2),
  ('Large',  70, 100, 28, 40, 60, 3);

INSERT INTO public.license_options (slug, name, description, price_modifier, sort_order) VALUES
  ('personal',   'Personal',   'Personal, non-commercial use',         0, 1),
  ('editorial',  'Editorial',  'News, blogs and editorial publishing', 49, 2),
  ('commercial', 'Commercial', 'Advertising and commercial projects', 149, 3);

INSERT INTO public.categories (slug, name, sort_order) VALUES
  ('landscape','Landscape',1), ('wildlife','Wildlife',2), ('portrait','Portrait',3), ('street','Street',4),
  ('architecture','Architecture',5), ('culture','Culture & People',6), ('aerial','Aerial',7), ('abstract','Abstract',8);

-- 11. Privileges: browser roles get nothing; the API role gets least privilege.
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

GRANT USAGE ON SCHEMA public TO photolab_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO photolab_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO photolab_app;

-- Roles/bans are managed only from the dashboard SQL editor, never by the API.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM photolab_app;
-- Append-only audit tables; orders and order lines are never deleted or rewritten by the app.
REVOKE UPDATE, DELETE, TRUNCATE ON public.admin_audit_log, public.webhook_events, public.download_log FROM photolab_app;
REVOKE DELETE ON public.orders, public.order_items FROM photolab_app;
REVOKE UPDATE ON public.order_items FROM photolab_app;

-- 12. Row level security: on for every table; only the API role has a policy.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY app_full_access ON public.%I FOR ALL TO photolab_app USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
