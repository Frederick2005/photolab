/*
# Lumina Library – Core Schema

## Overview
Creates all tables for the Lumina Library premium photography marketplace.
This is a public-facing store (no per-user row isolation required for browsing);
cart/wishlist/orders are scoped to authenticated users where sign-in exists,
but browsing is fully public.

## New Tables

### photos
Core content table. Stores all photograph metadata including EXIF data,
pricing, availability flags, and SEO fields.

### collections
Curated groupings of photos (Landscapes, Wildlife, Architecture, etc.)

### categories
Taxonomy: Theme, Country, Style, etc.

### photo_collections (join)
Many-to-many between photos and collections.

### photo_categories (join)
Many-to-many between photos and categories.

### frames
Available frame options with preview image URLs.

### print_sizes
Standard print dimensions with price modifiers.

### cart_items
Session-scoped shopping cart (uses session_id for guest carts).

### wishlist_items
Saved items per authenticated user.

### orders
Purchase records linked to authenticated users.

### order_items
Line items per order.

### reviews
Customer reviews on photos.

### journal_posts
Editorial blog content.

### newsletter_subscribers
Email list for marketing.

## Security
- All tables have RLS enabled.
- Public content (photos, collections, categories, frames, print_sizes, journal_posts)
  is readable by anon + authenticated.
- Cart/wishlist/orders are owner-scoped to authenticated users, plus guest
  cart support via session_id for cart_items.
- Reviews require authentication to write, are public to read.
*/

-- ─── PHOTOS ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS photos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          text UNIQUE NOT NULL,
  title         text NOT NULL,
  description   text,
  photographer  text NOT NULL DEFAULT 'Lumina Studio',
  image_url     text NOT NULL,
  thumb_url     text,
  medium_url    text,
  watermark_url text,
  width         integer,
  height        integer,
  orientation   text CHECK (orientation IN ('landscape','portrait','square')),
  dominant_color text,
  -- EXIF
  camera        text,
  lens          text,
  iso           integer,
  shutter_speed text,
  aperture      text,
  focal_length  text,
  taken_at      date,
  location      text,
  country       text,
  latitude      numeric(9,6),
  longitude     numeric(9,6),
  -- Commerce
  price_digital numeric(10,2) NOT NULL DEFAULT 0,
  price_print   numeric(10,2) NOT NULL DEFAULT 0,
  is_featured   boolean NOT NULL DEFAULT false,
  is_bestseller boolean NOT NULL DEFAULT false,
  is_limited    boolean NOT NULL DEFAULT false,
  edition_size  integer,
  edition_sold  integer DEFAULT 0,
  print_available    boolean NOT NULL DEFAULT true,
  download_available boolean NOT NULL DEFAULT true,
  -- SEO / meta
  alt_text      text,
  tags          text[] DEFAULT '{}',
  keywords      text[] DEFAULT '{}',
  copyright     text,
  license       text DEFAULT 'personal',
  -- Counts (denormalised for speed)
  view_count    integer NOT NULL DEFAULT 0,
  like_count    integer NOT NULL DEFAULT 0,
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

ALTER TABLE photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_photos" ON photos;
CREATE POLICY "public_read_photos" ON photos FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "auth_insert_photos" ON photos;
CREATE POLICY "auth_insert_photos" ON photos FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_photos" ON photos;
CREATE POLICY "auth_update_photos" ON photos FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_photos" ON photos;
CREATE POLICY "auth_delete_photos" ON photos FOR DELETE TO authenticated USING (true);

-- ─── COLLECTIONS ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS collections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text UNIQUE NOT NULL,
  name        text NOT NULL,
  description text,
  cover_url   text,
  sort_order  integer DEFAULT 0,
  photo_count integer NOT NULL DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_collections" ON collections;
CREATE POLICY "public_read_collections" ON collections FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "auth_write_collections" ON collections;
CREATE POLICY "auth_write_collections" ON collections FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_collections" ON collections;
CREATE POLICY "auth_update_collections" ON collections FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- ─── CATEGORIES ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text UNIQUE NOT NULL,
  name        text NOT NULL,
  type        text NOT NULL DEFAULT 'theme',
  description text,
  icon        text,
  cover_url   text,
  photo_count integer NOT NULL DEFAULT 0,
  sort_order  integer DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_categories" ON categories;
CREATE POLICY "public_read_categories" ON categories FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "auth_write_categories" ON categories;
CREATE POLICY "auth_write_categories" ON categories FOR INSERT TO authenticated WITH CHECK (true);

-- ─── PHOTO_COLLECTIONS ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS photo_collections (
  photo_id      uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  sort_order    integer DEFAULT 0,
  PRIMARY KEY (photo_id, collection_id)
);

ALTER TABLE photo_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_photo_collections" ON photo_collections;
CREATE POLICY "public_read_photo_collections" ON photo_collections FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "auth_write_photo_collections" ON photo_collections;
CREATE POLICY "auth_write_photo_collections" ON photo_collections FOR INSERT TO authenticated WITH CHECK (true);

-- ─── PHOTO_CATEGORIES ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS photo_categories (
  photo_id    uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (photo_id, category_id)
);

ALTER TABLE photo_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_photo_categories" ON photo_categories;
CREATE POLICY "public_read_photo_categories" ON photo_categories FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "auth_write_photo_categories" ON photo_categories;
CREATE POLICY "auth_write_photo_categories" ON photo_categories FOR INSERT TO authenticated WITH CHECK (true);

-- ─── FRAMES ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS frames (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text UNIQUE NOT NULL,
  name         text NOT NULL,
  description  text,
  preview_url  text,
  price_modifier numeric(10,2) NOT NULL DEFAULT 0,
  sort_order   integer DEFAULT 0
);

ALTER TABLE frames ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_frames" ON frames;
CREATE POLICY "public_read_frames" ON frames FOR SELECT TO anon, authenticated USING (true);

-- ─── PRINT_SIZES ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS print_sizes (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label        text NOT NULL,
  width_cm     numeric(6,1),
  height_cm    numeric(6,1),
  width_in     numeric(6,1),
  height_in    numeric(6,1),
  price_modifier numeric(10,2) NOT NULL DEFAULT 0,
  sort_order   integer DEFAULT 0
);

ALTER TABLE print_sizes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_print_sizes" ON print_sizes;
CREATE POLICY "public_read_print_sizes" ON print_sizes FOR SELECT TO anon, authenticated USING (true);

-- ─── CART_ITEMS ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cart_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  text,
  user_id     uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_id    uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  product_type text NOT NULL CHECK (product_type IN ('digital','print')),
  frame_id    uuid REFERENCES frames(id),
  size_id     uuid REFERENCES print_sizes(id),
  license     text DEFAULT 'personal',
  quantity    integer NOT NULL DEFAULT 1,
  unit_price  numeric(10,2) NOT NULL,
  created_at  timestamptz DEFAULT now(),
  CONSTRAINT cart_owner CHECK (session_id IS NOT NULL OR user_id IS NOT NULL)
);

ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cart_select" ON cart_items;
CREATE POLICY "cart_select" ON cart_items FOR SELECT TO anon, authenticated
  USING (
    (user_id IS NOT NULL AND auth.uid() = user_id) OR
    (session_id IS NOT NULL)
  );

DROP POLICY IF EXISTS "cart_insert" ON cart_items;
CREATE POLICY "cart_insert" ON cart_items FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "cart_update" ON cart_items;
CREATE POLICY "cart_update" ON cart_items FOR UPDATE TO anon, authenticated
  USING (
    (user_id IS NOT NULL AND auth.uid() = user_id) OR
    (session_id IS NOT NULL)
  ) WITH CHECK (true);

DROP POLICY IF EXISTS "cart_delete" ON cart_items;
CREATE POLICY "cart_delete" ON cart_items FOR DELETE TO anon, authenticated
  USING (
    (user_id IS NOT NULL AND auth.uid() = user_id) OR
    (session_id IS NOT NULL)
  );

-- ─── WISHLIST_ITEMS ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS wishlist_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_id   uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, photo_id)
);

ALTER TABLE wishlist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wishlist_select" ON wishlist_items;
CREATE POLICY "wishlist_select" ON wishlist_items FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlist_insert" ON wishlist_items;
CREATE POLICY "wishlist_insert" ON wishlist_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlist_delete" ON wishlist_items;
CREATE POLICY "wishlist_delete" ON wishlist_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ─── ORDERS ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','shipped','delivered','cancelled','refunded')),
  subtotal        numeric(10,2) NOT NULL DEFAULT 0,
  tax             numeric(10,2) NOT NULL DEFAULT 0,
  shipping        numeric(10,2) NOT NULL DEFAULT 0,
  total           numeric(10,2) NOT NULL DEFAULT 0,
  stripe_payment_intent text,
  shipping_address jsonb,
  billing_address  jsonb,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orders_select" ON orders;
CREATE POLICY "orders_select" ON orders FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "orders_insert" ON orders;
CREATE POLICY "orders_insert" ON orders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ─── ORDER_ITEMS ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  photo_id     uuid NOT NULL REFERENCES photos(id),
  product_type text NOT NULL,
  frame_id     uuid REFERENCES frames(id),
  size_id      uuid REFERENCES print_sizes(id),
  license      text,
  quantity     integer NOT NULL DEFAULT 1,
  unit_price   numeric(10,2) NOT NULL,
  total_price  numeric(10,2) NOT NULL
);

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "order_items_select" ON order_items;
CREATE POLICY "order_items_select" ON order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id AND orders.user_id = auth.uid()));

-- ─── REVIEWS ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id   uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  rating     integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       text,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, photo_id)
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviews_public_read" ON reviews;
CREATE POLICY "reviews_public_read" ON reviews FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "reviews_auth_insert" ON reviews;
CREATE POLICY "reviews_auth_insert" ON reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ─── JOURNAL_POSTS ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS journal_posts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text UNIQUE NOT NULL,
  title        text NOT NULL,
  excerpt      text,
  body         text,
  cover_url    text,
  category     text DEFAULT 'story',
  author       text DEFAULT 'Lumina Studio',
  published    boolean DEFAULT false,
  published_at timestamptz,
  created_at   timestamptz DEFAULT now()
);

ALTER TABLE journal_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_journal" ON journal_posts;
CREATE POLICY "public_read_journal" ON journal_posts FOR SELECT TO anon, authenticated USING (published = true);

-- ─── NEWSLETTER_SUBSCRIBERS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email      text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_insert_newsletter" ON newsletter_subscribers;
CREATE POLICY "anon_insert_newsletter" ON newsletter_subscribers FOR INSERT TO anon, authenticated WITH CHECK (true);

-- ─── INDEXES ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS photos_featured     ON photos (is_featured) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS photos_bestseller   ON photos (is_bestseller) WHERE is_bestseller = true;
CREATE INDEX IF NOT EXISTS photos_limited      ON photos (is_limited) WHERE is_limited = true;
CREATE INDEX IF NOT EXISTS photos_country      ON photos (country);
CREATE INDEX IF NOT EXISTS photos_orientation  ON photos (orientation);
CREATE INDEX IF NOT EXISTS photos_tags         ON photos USING gin(tags);
CREATE INDEX IF NOT EXISTS photos_slug         ON photos (slug);
CREATE INDEX IF NOT EXISTS collections_slug    ON collections (slug);
CREATE INDEX IF NOT EXISTS categories_slug     ON categories (slug);
CREATE INDEX IF NOT EXISTS categories_type     ON categories (type);
CREATE INDEX IF NOT EXISTS journal_posts_slug  ON journal_posts (slug);
CREATE INDEX IF NOT EXISTS cart_items_session  ON cart_items (session_id);
CREATE INDEX IF NOT EXISTS cart_items_user     ON cart_items (user_id);
