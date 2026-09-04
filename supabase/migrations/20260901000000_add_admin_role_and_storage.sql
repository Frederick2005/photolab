/*
# Admin role + photo uploads

## Problem
As of the previous security migration, writes to `photos`, `collections`,
`categories`, and their join tables are restricted to the service role only
— correctly closing the earlier "any authenticated user can edit the
catalog" hole, but as a side effect there was no way for the site owner to
manage the catalog through the app itself at all: only direct database/
dashboard access could add or edit a photo. There was also no photo-upload
feature or storage bucket of any kind.

## Fix
Introduce a real, narrow admin-role concept and grant *admins specifically*
(not "any authenticated user") write access to the catalog tables, plus a
Storage bucket for photo files with the same admin-only write / public-read
shape.

## Bootstrapping the first admin
This migration creates the `profiles` table and a trigger that gives every
new signup a profile row with `is_admin = false`. Nothing in the app can
set `is_admin = true` on its own (see RLS below) — that's intentional, the
same way `orders.status` can't be self-escalated to 'paid'. To make
yourself the first admin, sign up normally through the app, then run this
once in the Supabase SQL editor (which runs as the service role, bypassing
RLS):

    update profiles set is_admin = true where id = 'YOUR-USER-UUID';

(Find your user UUID under Authentication > Users in the Supabase dashboard.)
From then on, that admin can promote other users the same way — there is no
UI for granting adminship, deliberately, since that's a sensitive enough
action to keep out of the anon-key client entirely.
*/

-- ─── profiles + admin role ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  is_admin   boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
CREATE POLICY "profiles_select_own"
ON profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- No INSERT/UPDATE/DELETE policy for authenticated/anon: profile rows are
-- created only by the trigger below (as the table owner, bypassing RLS),
-- and is_admin can only ever be changed by the service role. This is what
-- prevents a user from granting themselves adminship.

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO profiles (id) VALUES (new.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Backfill profiles for any users who signed up before this migration.
INSERT INTO profiles (id)
SELECT id FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- Helper usable inside other tables' RLS policies. SECURITY DEFINER so it
-- can read `profiles` regardless of the calling user's own RLS visibility
-- into that table (avoids recursive-policy issues).
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_admin FROM profiles WHERE id = auth.uid()), false);
$$;

REVOKE ALL ON FUNCTION is_admin() FROM public;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

-- ─── Admin-scoped catalog write access ─────────────────────────────────────
-- Grants write access to admins specifically (not "any authenticated
-- user" — that was the earlier vulnerability). Service role still bypasses
-- RLS entirely, so nothing about existing service-role-based tooling
-- changes.
DROP POLICY IF EXISTS "admin_insert_photos" ON photos;
CREATE POLICY "admin_insert_photos" ON photos FOR INSERT TO authenticated WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_update_photos" ON photos;
CREATE POLICY "admin_update_photos" ON photos FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_delete_photos" ON photos;
CREATE POLICY "admin_delete_photos" ON photos FOR DELETE TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "admin_insert_collections" ON collections;
CREATE POLICY "admin_insert_collections" ON collections FOR INSERT TO authenticated WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_update_collections" ON collections;
CREATE POLICY "admin_update_collections" ON collections FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_delete_collections" ON collections;
CREATE POLICY "admin_delete_collections" ON collections FOR DELETE TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "admin_insert_categories" ON categories;
CREATE POLICY "admin_insert_categories" ON categories FOR INSERT TO authenticated WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_update_categories" ON categories;
CREATE POLICY "admin_update_categories" ON categories FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_delete_categories" ON categories;
CREATE POLICY "admin_delete_categories" ON categories FOR DELETE TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "admin_write_photo_collections" ON photo_collections;
CREATE POLICY "admin_write_photo_collections" ON photo_collections FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
DROP POLICY IF EXISTS "admin_write_photo_categories" ON photo_categories;
CREATE POLICY "admin_write_photo_categories" ON photo_categories FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- ─── Storage bucket for photo uploads ──────────────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "photos_bucket_public_read" ON storage.objects;
CREATE POLICY "photos_bucket_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'photos');

DROP POLICY IF EXISTS "photos_bucket_admin_insert" ON storage.objects;
CREATE POLICY "photos_bucket_admin_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'photos' AND is_admin());

DROP POLICY IF EXISTS "photos_bucket_admin_update" ON storage.objects;
CREATE POLICY "photos_bucket_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'photos' AND is_admin())
WITH CHECK (bucket_id = 'photos' AND is_admin());

DROP POLICY IF EXISTS "photos_bucket_admin_delete" ON storage.objects;
CREATE POLICY "photos_bucket_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'photos' AND is_admin());
