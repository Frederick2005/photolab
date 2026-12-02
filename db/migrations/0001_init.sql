-- Oscar's PhotoHub — Neon Postgres schema (v1)
--
-- Auth lives in Neon Auth (schema neon_auth). Users are neon_auth."user"(id uuid);
-- admin access = neon_auth."user".role = 'admin'.
-- Access control is enforced by the backend API (single least-privilege DB role),
-- not by row-level security: the browser never talks to the database directly.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

-- ─── CATALOG ──────────────────────────────────────────────────────────────────
CREATE TABLE photos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 200),
  title          text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description    text,
  photographer   text NOT NULL DEFAULT 'Oscar',
  -- Public display images (watermarked / resized) — safe to expose
  image_url      text NOT NULL,
  thumb_url      text,
  medium_url     text,
  watermark_url  text,
  -- Private full-resolution original in R2. NEVER exposed to clients; only
  -- streamed by the download endpoint after payment is verified.
  original_key   text,
  width          integer CHECK (width > 0),
  height         integer CHECK (height > 0),
  orientation    text CHECK (orientation IN ('landscape','portrait','square')),
  dominant_color text,
  -- EXIF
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
  -- Commerce (USD)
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
  -- SEO / meta
  alt_text       text,
  tags           text[] NOT NULL DEFAULT '{}',
  keywords       text[] NOT NULL DEFAULT '{}',
  copyright      text,
  license        text DEFAULT 'personal',
  -- Counters (maintained by backend / triggers)
  view_count     integer NOT NULL DEFAULT 0,
  like_count     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  -- Can never oversell a limited edition, even under concurrent checkouts
  CONSTRAINT photos_edition_not_oversold
    CHECK (edition_size IS NULL OR edition_sold <= edition_size),
  -- Safe, indexable text for the Explore search box
  search_text    text GENERATED ALWAYS AS (
    lower(title || ' ' || photographer || ' ' || coalesce(country, '') || ' ' || coalesce(location, ''))
  ) STORED
);

CREATE INDEX photos_created_idx     ON photos (created_at DESC) WHERE is_published;
CREATE INDEX photos_featured_idx    ON photos (created_at DESC) WHERE is_published AND is_featured;
CREATE INDEX photos_bestseller_idx  ON photos (view_count DESC) WHERE is_published AND is_bestseller;
CREATE INDEX photos_limited_idx     ON photos (created_at DESC) WHERE is_published AND is_limited;
CREATE INDEX photos_popular_idx     ON photos (view_count DESC) WHERE is_published;
CREATE INDEX photos_price_idx       ON photos (price_digital)   WHERE is_published;
CREATE INDEX photos_orientation_idx ON photos (orientation)     WHERE is_published;
CREATE INDEX photos_country_idx     ON photos (country);
CREATE INDEX photos_tags_idx        ON photos USING gin (tags);
CREATE INDEX photos_search_idx      ON photos USING gin (search_text gin_trgm_ops);

CREATE TRIGGER photos_set_updated_at
  BEFORE UPDATE OF slug, title, description, photographer, image_url, thumb_url, medium_url,
    watermark_url, original_key, price_digital, price_print, is_featured, is_bestseller,
    is_limited, edition_size, print_available, download_available, is_published,
    alt_text, tags, keywords, license
  ON photos FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE collections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  cover_url   text,
  sort_order  integer NOT NULL DEFAULT 0,
  photo_count integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE categories (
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
CREATE INDEX categories_type_idx ON categories (type);

CREATE TABLE photo_collections (
  photo_id      uuid NOT NULL REFERENCES photos(id)      ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  sort_order    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (photo_id, collection_id)
);
CREATE INDEX photo_collections_collection_idx ON photo_collections (collection_id, sort_order);

CREATE TABLE photo_categories (
  photo_id    uuid NOT NULL REFERENCES photos(id)     ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (photo_id, category_id)
);
CREATE INDEX photo_categories_category_idx ON photo_categories (category_id);

-- Keep denormalised counts correct automatically
CREATE OR REPLACE FUNCTION refresh_collection_count() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE cid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN cid := OLD.collection_id; ELSE cid := NEW.collection_id; END IF;
  UPDATE collections
     SET photo_count = (SELECT count(*) FROM photo_collections WHERE collection_id = cid)
   WHERE id = cid;
  RETURN NULL;
END $$;

CREATE TRIGGER photo_collections_count
  AFTER INSERT OR DELETE ON photo_collections
  FOR EACH ROW EXECUTE FUNCTION refresh_collection_count();

CREATE OR REPLACE FUNCTION refresh_category_count() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE cid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN cid := OLD.category_id; ELSE cid := NEW.category_id; END IF;
  UPDATE categories
     SET photo_count = (SELECT count(*) FROM photo_categories WHERE category_id = cid)
   WHERE id = cid;
  RETURN NULL;
END $$;

CREATE TRIGGER photo_categories_count
  AFTER INSERT OR DELETE ON photo_categories
  FOR EACH ROW EXECUTE FUNCTION refresh_category_count();

-- ─── PRINT / LICENSE OPTIONS (prices are authoritative here, not in code) ─────
CREATE TABLE frames (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  name           text NOT NULL,
  description    text,
  preview_url    text,
  price_modifier numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_modifier >= 0),
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);

CREATE TABLE print_sizes (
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

CREATE TABLE license_options (
  slug           text PRIMARY KEY,
  name           text NOT NULL,
  description    text,
  price_modifier numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_modifier >= 0),
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);

-- ─── USER DATA (user_id -> Neon Auth user) ────────────────────────────────────
CREATE TABLE wishlist_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  photo_id   uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, photo_id)
);
CREATE INDEX wishlist_items_photo_idx ON wishlist_items (photo_id);

CREATE OR REPLACE FUNCTION refresh_like_count() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE pid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN pid := OLD.photo_id; ELSE pid := NEW.photo_id; END IF;
  UPDATE photos
     SET like_count = (SELECT count(*) FROM wishlist_items WHERE photo_id = pid)
   WHERE id = pid;
  RETURN NULL;
END $$;

CREATE TRIGGER wishlist_like_count
  AFTER INSERT OR DELETE ON wishlist_items
  FOR EACH ROW EXECUTE FUNCTION refresh_like_count();

CREATE TABLE reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id   uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  rating     integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       text CHECK (length(body) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, photo_id)
);
CREATE INDEX reviews_photo_idx ON reviews (photo_id, created_at DESC);
CREATE TRIGGER reviews_set_updated_at BEFORE UPDATE ON reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── ORDERS ───────────────────────────────────────────────────────────────────
CREATE TABLE orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  user_id          uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE RESTRICT,
  status           text NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','paid','failed','cancelled','shipped','delivered','refunded')),
  currency         text NOT NULL DEFAULT 'USD',
  subtotal         numeric(10,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax              numeric(10,2) NOT NULL DEFAULT 0 CHECK (tax >= 0),
  shipping         numeric(10,2) NOT NULL DEFAULT 0 CHECK (shipping >= 0),
  total            numeric(10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  -- Payment (Flutterwave mobile money)
  payment_provider text CHECK (payment_provider IN ('flutterwave_mtn','flutterwave_airtel')),
  payment_ref      text UNIQUE,            -- our tx_ref sent to Flutterwave
  provider_txn_id  text,                   -- Flutterwave's transaction id
  charged_amount   numeric(14,2),          -- what we actually asked the customer to pay
  charged_currency text,
  exchange_rate    numeric(12,4),
  paid_at          timestamptz,
  -- Customer snapshot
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
CREATE INDEX orders_user_idx    ON orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx  ON orders (status, created_at DESC);
CREATE INDEX orders_pending_idx ON orders (created_at) WHERE status = 'pending';
CREATE TRIGGER orders_set_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  -- Keep order history even if a photo/option is later deleted
  photo_id     uuid REFERENCES photos(id)       ON DELETE SET NULL,
  frame_id     uuid REFERENCES frames(id)       ON DELETE SET NULL,
  size_id      uuid REFERENCES print_sizes(id)  ON DELETE SET NULL,
  product_type text NOT NULL CHECK (product_type IN ('digital','print')),
  license      text,
  quantity     integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 20),
  unit_price   numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  total_price  numeric(10,2) NOT NULL CHECK (total_price >= 0),
  -- Snapshots at time of purchase
  title        text NOT NULL,
  photographer text,
  thumb_url    text,
  frame_name   text,
  size_label   text,
  CONSTRAINT order_items_total_matches CHECK (total_price = unit_price * quantity),
  CONSTRAINT order_items_digital_shape CHECK (product_type <> 'digital' OR (frame_id IS NULL AND size_id IS NULL))
);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX order_items_photo_idx ON order_items (photo_id);

CREATE TABLE download_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  ip_address    text,
  downloaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX download_log_item_idx ON download_log (order_item_id);
CREATE INDEX download_log_user_idx ON download_log (user_id, downloaded_at DESC);

-- ─── CONTENT & MARKETING ──────────────────────────────────────────────────────
CREATE TABLE journal_posts (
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
CREATE INDEX journal_posts_published_idx ON journal_posts (published_at DESC) WHERE published;

CREATE TABLE newsletter_subscribers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254),
  unsubscribed_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX newsletter_email_uq ON newsletter_subscribers (lower(email));

CREATE TABLE contact_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (length(name) <= 200),
  email      text NOT NULL CHECK (length(email) <= 254),
  subject    text NOT NULL DEFAULT 'general',
  message    text NOT NULL CHECK (length(message) <= 5000),
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','replied','archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contact_submissions_status_idx ON contact_submissions (status, created_at DESC);
CREATE INDEX contact_submissions_rate_idx   ON contact_submissions (lower(email), created_at);

-- ─── OPERATIONS ───────────────────────────────────────────────────────────────
-- Payment webhooks are retried by Flutterwave; this makes processing idempotent.
CREATE TABLE webhook_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider    text NOT NULL,
  event_id    text NOT NULL,
  payload     jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, event_id)
);

CREATE TABLE admin_audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id   uuid REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  text,
  details    jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_log_created_idx ON admin_audit_log (created_at DESC);

-- ─── SEED DATA ────────────────────────────────────────────────────────────────
INSERT INTO frames (slug, name, description, price_modifier, sort_order) VALUES
  ('natural-oak',   'Natural Oak',   'Warm solid oak frame',          20, 1),
  ('matte-black',   'Matte Black',   'Minimal black wood frame',      25, 2),
  ('brushed-metal', 'Brushed Metal', 'Contemporary aluminum frame',   35, 3);

INSERT INTO print_sizes (label, width_cm, height_cm, width_in, height_in, price_modifier, sort_order) VALUES
  ('Small',  30,  40, 12, 16,  0, 1),
  ('Medium', 50,  70, 20, 28, 25, 2),
  ('Large',  70, 100, 28, 40, 60, 3);

INSERT INTO license_options (slug, name, description, price_modifier, sort_order) VALUES
  ('personal',   'Personal',   'Personal, non-commercial use',        0, 1),
  ('editorial',  'Editorial',  'News, blogs and editorial publishing', 49, 2),
  ('commercial', 'Commercial', 'Advertising and commercial projects', 149, 3);
