-- =====================================================================
-- Raquel Ford: database security hardening
-- =====================================================================
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
--
-- BEFORE RUNNING: replace admin@example.com in STEP 1 with the email
-- address the admin signs in with (add more emails if several people
-- manage the site). After running, every admin must SIGN OUT and SIGN
-- BACK IN once, so their login picks up the admin flag.
--
-- What this does:
--   * Only admins (accounts flagged in STEP 1) can create, edit or delete
--     articles, categories, tags, media, page layouts, site settings and
--     magazine PDFs.
--   * Readers can still read published content, post comments, subscribe
--     to the newsletter and record article views.
--   * Newsletter subscriber emails are readable by admins only.
--   * Draft articles are hidden from the public.
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- STEP 1: mark the admin account(s). EDIT THE EMAIL BELOW.
-- The flag lives in app_metadata, which users cannot change themselves.
-- ---------------------------------------------------------------------
UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"is_admin": true}'::jsonb
WHERE lower(email) IN (lower('admin@example.com'));

-- Stop here if no admin was found, so nobody gets locked out.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM auth.users WHERE (raw_app_meta_data ->> 'is_admin')::boolean IS TRUE
    ) THEN
        RAISE EXCEPTION 'No admin account found. Put the admin''s sign-in email in STEP 1 and run the script again. No security rules were changed.';
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- STEP 2: helper used by every rule below.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
    SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false);
$$;

-- ---------------------------------------------------------------------
-- STEP 3: remove every existing rule on the site's tables
-- (the old ones let anyone write).
-- ---------------------------------------------------------------------
DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('media', 'tags', 'categories', 'articles', 'comments',
                            'newsletter_subscribers', 'page_templates', 'block_instances',
                            'site_settings', 'analytics_events', 'profiles')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- STEP 4: new rules.
-- ---------------------------------------------------------------------

-- Content anyone can read and only admins can change.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['media', 'tags', 'categories', 'page_templates', 'block_instances', 'site_settings']
    LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
            EXECUTE format('CREATE POLICY "Public read" ON public.%I FOR SELECT USING (true)', t);
            EXECUTE format('CREATE POLICY "Admin insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_admin())', t);
            EXECUTE format('CREATE POLICY "Admin update" ON public.%I FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t);
            EXECUTE format('CREATE POLICY "Admin delete" ON public.%I FOR DELETE TO authenticated USING (public.is_admin())', t);
        END IF;
    END LOOP;
END $$;

-- Articles: the public sees published articles only; admins see everything.
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read published" ON public.articles
    FOR SELECT USING (status = 'published' OR public.is_admin());
CREATE POLICY "Admin insert" ON public.articles
    FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admin update" ON public.articles
    FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete" ON public.articles
    FOR DELETE TO authenticated USING (public.is_admin());

-- Comments: anyone can read and post; only admins can edit or delete.
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON public.comments FOR SELECT USING (true);
CREATE POLICY "Public insert" ON public.comments FOR INSERT WITH CHECK (true);
CREATE POLICY "Admin update" ON public.comments
    FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete" ON public.comments
    FOR DELETE TO authenticated USING (public.is_admin());

-- Newsletter: anyone can subscribe; only admins can see or manage subscribers.
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public subscribe" ON public.newsletter_subscribers FOR INSERT WITH CHECK (true);
CREATE POLICY "Admin read" ON public.newsletter_subscribers
    FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admin update" ON public.newsletter_subscribers
    FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete" ON public.newsletter_subscribers
    FOR DELETE TO authenticated USING (public.is_admin());

-- Analytics (if the table exists): anyone can record a view or share; admins read.
DO $$
BEGIN
    IF to_regclass('public.analytics_events') IS NOT NULL THEN
        ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Public insert" ON public.analytics_events FOR INSERT WITH CHECK (true);
        CREATE POLICY "Admin read" ON public.analytics_events
            FOR SELECT TO authenticated USING (public.is_admin());
        CREATE POLICY "Admin delete" ON public.analytics_events
            FOR DELETE TO authenticated USING (public.is_admin());
    END IF;
END $$;

-- Profiles (if the table exists): people manage their own row; admins see all.
DO $$
BEGIN
    IF to_regclass('public.profiles') IS NOT NULL THEN
        ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Own or admin read" ON public.profiles
            FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());
        CREATE POLICY "Own insert" ON public.profiles
            FOR INSERT TO authenticated WITH CHECK (id = auth.uid() OR public.is_admin());
        CREATE POLICY "Own or admin update" ON public.profiles
            FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_admin())
            WITH CHECK (id = auth.uid() OR public.is_admin());
        CREATE POLICY "Admin delete" ON public.profiles
            FOR DELETE TO authenticated USING (public.is_admin());
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- STEP 5: magazine PDFs: only admins can upload, replace or delete.
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Magazines admin insert" ON storage.objects;
CREATE POLICY "Magazines admin insert" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'magazines' AND public.is_admin());

DROP POLICY IF EXISTS "Magazines admin update" ON storage.objects;
CREATE POLICY "Magazines admin update" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'magazines' AND public.is_admin());

DROP POLICY IF EXISTS "Magazines admin delete" ON storage.objects;
CREATE POLICY "Magazines admin delete" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'magazines' AND public.is_admin());

-- ---------------------------------------------------------------------
-- Check: lists the admin account(s). You should see the admin's email.
-- ---------------------------------------------------------------------
SELECT email, raw_app_meta_data ->> 'is_admin' AS is_admin
FROM auth.users
WHERE (raw_app_meta_data ->> 'is_admin')::boolean IS TRUE;
