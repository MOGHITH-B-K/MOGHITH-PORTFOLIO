-- ============================================================
-- ADMIN LOCKDOWN MIGRATION FOR THE EXISTING SUPABASE PROJECT
-- Run once in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- What this changes:
--   * Drops the old open "public write" policies (FOR ALL USING (true))
--     that let ANY visitor insert/update/delete portfolio content.
--   * Keeps/creates public SELECT-only policies so the live site can
--     read content with the publishable (anon) key.
--   * Writes now happen only server-side via /api/admin/content
--     using the service-role key, after admin password login.
--   * Enables Supabase Realtime change events so an already-open
--     public page refreshes when admin saves new content.
--
-- Handles BOTH table naming sets found in this project:
--   modern plural:  profiles, experiences, educations, projects, certificates, contacts
--   legacy singular: profile, experience, education, projects, certificates, contact
-- Tables that do not exist are skipped. Safe to re-run.
-- Data is not touched.
-- ============================================================

DO $$ DECLARE
    t TEXT;
    pol RECORD;
    tables TEXT[] := ARRAY[
        'profiles', 'experiences', 'educations', 'projects', 'certificates', 'contacts',
        'profile', 'experience', 'education', 'contact'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        -- Skip tables that do not exist in this project
        IF to_regclass('public.' || t) IS NULL THEN
            CONTINUE;
        END IF;

        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);

        -- Drop every FOR ALL ("write") policy, whatever it was named.
        -- SELECT-only read policies are left in place.
        FOR pol IN
            SELECT policyname FROM pg_policies
            WHERE schemaname = 'public' AND tablename = t AND cmd = 'ALL'
        LOOP
            EXECUTE format('DROP POLICY %I ON %I', pol.policyname, t);
        END LOOP;

        -- Ensure a public read policy exists
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public' AND tablename = t AND cmd = 'SELECT'
        ) THEN
            EXECUTE format(
                'CREATE POLICY %I ON %I FOR SELECT USING (true)',
                'Public ' || t || ' read', t
            );
        END IF;

        -- Realtime publication (only for tables that exist)
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', t);
        END IF;
    END LOOP;
END $$;
