-- SECURITY: run supabase_security_hardening.sql afterwards; it restricts uploads
-- to admin accounts (this file allows any signed-in user).

-- Magazine PDF storage
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Creates a public "magazines" bucket so readers can download issues directly,
-- and lets signed-in admins upload, replace and delete PDFs.

-- 1. Public bucket, PDFs only, 50 MB per file (the Free plan maximum).
--    On a paid plan you can raise file_size_limit, e.g. 209715200 for 200 MB.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('magazines', 'magazines', true, 52428800, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Anyone can read (download) magazine files.
DROP POLICY IF EXISTS "Magazines public read" ON storage.objects;
CREATE POLICY "Magazines public read" ON storage.objects
    FOR SELECT USING (bucket_id = 'magazines');

-- 3. Only signed-in users (the admin) can upload, change or delete them.
DROP POLICY IF EXISTS "Magazines admin insert" ON storage.objects;
CREATE POLICY "Magazines admin insert" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'magazines');

DROP POLICY IF EXISTS "Magazines admin update" ON storage.objects;
CREATE POLICY "Magazines admin update" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'magazines');

DROP POLICY IF EXISTS "Magazines admin delete" ON storage.objects;
CREATE POLICY "Magazines admin delete" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'magazines');
