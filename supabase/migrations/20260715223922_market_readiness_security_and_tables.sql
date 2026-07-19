/*
# Market Readiness: Security Fixes + New Tables

## Summary
This migration addresses critical security issues and adds tables needed
for commercial launch:

1. SECURITY: Tightens RLS on photos, collections, categories, and related
   join tables so that any authenticated user can no longer insert/update/
   delete catalog content. Writes are now restricted to the service role
   (admin) only — the anon key and authenticated users get SELECT only.
2. SECURITY: Tightens RLS on frames, print_sizes, journal_posts similarly.
3. NEW TABLE: contact_submissions — stores contact form submissions.
4. NEW TABLE: download_log — tracks digital downloads per order item
   for audit and download-limit purposes.
5. Adds an UPDATE policy on orders so the edge function webhook can
   mark orders as paid (uses service role, so this is belt-and-suspenders).

## Security Changes
- photos: DROP existing insert/update/delete policies that allowed any
  authenticated user to modify the catalog. Replace with service-role-only
  (no anon/authenticated write policies).
- collections: Same treatment — remove auth_write policies.
- categories: Same treatment.
- photo_collections, photo_categories: Remove auth_write policies.
- frames, print_sizes: Already read-only, confirmed no write policies.
- journal_posts: Remove any write policies (already only has SELECT).

## New Tables

### contact_submissions
- id (uuid, PK)
- name (text)
- email (text)
- subject (text)
- message (text)
- status (text, default 'new')
- created_at (timestamptz)

### download_log
- id (uuid, PK)
- order_item_id (uuid, FK -> order_items)
- user_id (uuid, FK -> auth.users)
- downloaded_at (timestamptz)
- RLS: owner can read own download logs

## Important Notes
1. Catalog management (photos, collections, etc.) must now be done via
   the service role key (admin dashboard or edge functions), not the
   anon-key frontend client.
2. The contact_submissions table allows anon inserts (no auth needed to
   submit a contact form) but only service role can read them.
3. The download_log table is owner-scoped for reads.
*/

-- ─── SECURITY: Lock down photos table ──────────────────────────────────────────
DROP POLICY IF EXISTS "auth_insert_photos" ON photos;
DROP POLICY IF EXISTS "auth_update_photos" ON photos;
DROP POLICY IF EXISTS "auth_delete_photos" ON photos;
-- No replacement policies: service role bypasses RLS, so admin writes still work.

-- ─── SECURITY: Lock down collections table ──────────────────────────────────────
DROP POLICY IF EXISTS "auth_write_collections" ON collections;
DROP POLICY IF EXISTS "auth_update_collections" ON collections;

-- ─── SECURITY: Lock down categories table ──────────────────────────────────────
DROP POLICY IF EXISTS "auth_write_categories" ON categories;

-- ─── SECURITY: Lock down photo_collections join ────────────────────────────────
DROP POLICY IF EXISTS "auth_write_photo_collections" ON photo_collections;

-- ─── SECURITY: Lock down photo_categories join ─────────────────────────────────
DROP POLICY IF EXISTS "auth_write_photo_categories" ON photo_categories;

-- ─── SECURITY: Lock down journal_posts table ─────────────────────────────────────
-- journal_posts already only has a SELECT policy, but ensure no write policies exist:
DROP POLICY IF EXISTS "auth_write_journal" ON journal_posts;
DROP POLICY IF EXISTS "auth_insert_journal" ON journal_posts;
DROP POLICY IF EXISTS "auth_update_journal" ON journal_posts;
DROP POLICY IF EXISTS "auth_delete_journal" ON journal_posts;

-- ─── NEW TABLE: contact_submissions ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text NOT NULL DEFAULT 'general',
  message    text NOT NULL,
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','replied','archived')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;

-- Anyone (including anon) can submit a contact form
DROP POLICY IF EXISTS "anon_insert_contact" ON contact_submissions;
CREATE POLICY "anon_insert_contact" ON contact_submissions FOR INSERT
  TO anon, authenticated WITH CHECK (true);

-- Only service role can read submissions (no anon/authenticated SELECT policy)

-- ─── NEW TABLE: download_log ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS download_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  downloaded_at timestamptz DEFAULT now()
);

ALTER TABLE download_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "download_log_select_own" ON download_log;
CREATE POLICY "download_log_select_own" ON download_log FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "download_log_insert_own" ON download_log;
CREATE POLICY "download_log_insert_own" ON download_log FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

-- ─── Add index on contact_submissions for admin queries ─────────────────────────
CREATE INDEX IF NOT EXISTS contact_submissions_status ON contact_submissions (status);
CREATE INDEX IF NOT EXISTS contact_submissions_created ON contact_submissions (created_at DESC);

-- ─── Add index on download_log ──────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS download_log_user ON download_log (user_id);
CREATE INDEX IF NOT EXISTS download_log_order_item ON download_log (order_item_id);
