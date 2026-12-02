-- KeepAlive v2: one table for every platform (Supabase, Streamlit, Render, Railway, ...)
-- Secrets live in their own table that the browser can never read.

-- 1. Targets: everything the dashboard shows. No secrets here.
CREATE TABLE public.targets (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform         TEXT NOT NULL CHECK (platform IN ('supabase', 'streamlit', 'render', 'railway', 'huggingface', 'custom')),
    name             TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    url              TEXT NOT NULL CHECK (url LIKE 'https://%'),
    path             TEXT,                 -- Supabase: table to query. Others: health route, e.g. /health
    interval_minutes INTEGER NOT NULL DEFAULT 1440 CHECK (interval_minutes BETWEEN 10 AND 10080),
    is_active        BOOLEAN NOT NULL DEFAULT true,
    has_secret       BOOLEAN NOT NULL DEFAULT false,
    last_ping_at     TIMESTAMPTZ,
    last_status      TEXT CHECK (last_status IN ('success', 'error')),
    last_latency_ms  INTEGER,
    last_message     TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX targets_user_id_idx ON public.targets (user_id);
ALTER TABLE public.targets ENABLE ROW LEVEL SECURITY;

-- Users can read, pause/resume and delete their own targets.
-- Creating and editing goes through the edge function, so secrets get encrypted.
CREATE POLICY "Read own targets"   ON public.targets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Update own targets" ON public.targets FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Delete own targets" ON public.targets FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_targets_updated_at
BEFORE UPDATE ON public.targets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Secrets: AES-GCM encrypted by the edge function.
-- RLS is on and there are NO policies, so only the server (secret key) can touch this table.
CREATE TABLE public.target_secrets (
    target_id  UUID PRIMARY KEY REFERENCES public.targets(id) ON DELETE CASCADE,
    secret_enc TEXT NOT NULL
);
ALTER TABLE public.target_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.target_secrets FROM anon, authenticated;

-- 3. Ping history.
CREATE TABLE public.pings (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    target_id   UUID NOT NULL REFERENCES public.targets(id) ON DELETE CASCADE,
    status      TEXT NOT NULL CHECK (status IN ('success', 'error')),
    http_status INTEGER,
    latency_ms  INTEGER,
    message     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX pings_target_created_idx ON public.pings (target_id, created_at DESC);
ALTER TABLE public.pings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read pings of own targets" ON public.pings FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.targets t WHERE t.id = pings.target_id AND t.user_id = auth.uid())
);

-- 4. Carry over your existing Supabase projects.
-- Old anon keys are copied as-is; the edge function encrypts them on their first ping.
-- No table is known yet, so these ping /auth/v1/health until you add one in the dashboard.
INSERT INTO public.targets (id, user_id, platform, name, url, interval_minutes, is_active, has_secret, created_at)
SELECT id, user_id, 'supabase', left(name, 80), rtrim(supabase_url, '/'),
       CASE ping_frequency WHEN 'hourly' THEN 60 WHEN 'weekly' THEN 10080 ELSE 1440 END,
       is_active, true, created_at
FROM public.projects
WHERE supabase_url LIKE 'https://%';

INSERT INTO public.target_secrets (target_id, secret_enc)
SELECT p.id, p.anon_key
FROM public.projects p
JOIN public.targets t ON t.id = p.id;

-- Once the new dashboard works, you can remove the old tables:
-- DROP TABLE public.ping_logs;
-- DROP TABLE public.projects;
