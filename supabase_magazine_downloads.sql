-- =====================================================================
-- Magazine download counter
-- Run once in the Supabase SQL Editor (after supabase_security_hardening.sql,
-- which creates public.is_admin()).
--
-- Each row is one download of a magazine PDF. Downloads are matched to an
-- issue by its PDF address, so counts stay with an issue when it moves to
-- Past Issues. Only admins can read the counts.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.magazine_downloads (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_url    text NOT NULL CHECK (char_length(file_url) <= 1000),
    issue_label text CHECK (char_length(issue_label) <= 200),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS magazine_downloads_file_url_idx ON public.magazine_downloads (file_url);
CREATE INDEX IF NOT EXISTS magazine_downloads_created_at_idx ON public.magazine_downloads (created_at);

ALTER TABLE public.magazine_downloads ENABLE ROW LEVEL SECURITY;

-- Newer Supabase projects don't expose new tables to the site automatically.
-- Row level security below still decides who can do what.
GRANT INSERT ON public.magazine_downloads TO anon, authenticated;
GRANT SELECT, DELETE ON public.magazine_downloads TO authenticated;

DROP POLICY IF EXISTS "Public insert" ON public.magazine_downloads;
DROP POLICY IF EXISTS "Admin read" ON public.magazine_downloads;
DROP POLICY IF EXISTS "Admin delete" ON public.magazine_downloads;

-- The site's download link records a row for each reader.
CREATE POLICY "Public insert" ON public.magazine_downloads
    FOR INSERT TO anon, authenticated WITH CHECK (true);
-- Only admins can see or clear the counts.
CREATE POLICY "Admin read" ON public.magazine_downloads
    FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admin delete" ON public.magazine_downloads
    FOR DELETE TO authenticated USING (public.is_admin());
