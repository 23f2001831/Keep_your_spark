-- Access levels
--   admin   : emails in the ADMIN_EMAILS function secret (you)
--   trusted : emails in this table, added from the admin panel. No app limit.
--   public  : everyone else. Limited to PUBLIC_TARGET_LIMIT apps (default 1).

CREATE TABLE public.trusted_users (
    email    TEXT PRIMARY KEY CHECK (email = lower(email)),
    note     TEXT CHECK (char_length(note) <= 120),
    added_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Server only: RLS on, no policies. The admin panel goes through the edge function.
ALTER TABLE public.trusted_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trusted_users FROM anon, authenticated;
