# Keep Your Spark

![Keep Your Spark](public/brand/logo-light.png)

📘 Full project guide: [docs/KeepAlive-Project-Guide.pdf](docs/KeepAlive-Project-Guide.pdf)

Keeps free-tier deployments from going to sleep: **Supabase, Streamlit, Render, Railway, Hugging Face Spaces** and any HTTPS URL.

| Platform | Sleeps after | How it is kept awake | Default |
| --- | --- | --- | --- |
| Supabase | 7 days without activity | Queries one table with your anon/publishable key | 1 day |
| Streamlit Community Cloud | 12 hours without visitors | Real headless browser visit, clicks "wake up" if asleep | 4 h |
| Render (free) | 15 min without traffic | HTTP GET, retried once on 502/503 | 10 min |
| Railway (free/serverless) | 5–10 min idle | HTTP GET, retried once on 502/503 | 10 min |
| Hugging Face Spaces (CPU basic) | 48 h without visitors | Real headless browser visit | 1 day |
| Other | depends | HTTP GET, any status < 500 = awake | 1 h |

> Streamlit ignores plain HTTP requests (you get a 200, but the app stays asleep), so those apps are opened in Chromium via Playwright.

## How it works

```
Vercel (React UI) ──reads──▶ Supabase DB (RLS: you only see your rows)
        │
        └──save/ping──▶ Edge function "keepalive" ──▶ encrypts keys (AES-256-GCM)
                               ▲
GitHub Actions, every 10 min ──┤  job 1: {"action":"run"}         → pings HTTP targets
                               └  job 2: {"action":"due-browser"} → Playwright visits Streamlit/HF
                                                                   → {"action":"report"}
```

## Access levels

The deployed app is open to anyone, so it can sit on a portfolio and recruiters can try it.

| Level | Who | Limit |
| --- | --- | --- |
| Admin | Emails in the `ADMIN_EMAILS` secret | No limit; sees the **Admin** tab |
| Trusted | People you add in **Admin → Add a trusted user** (before or after they sign up) | No limit |
| Free | Everyone else | `PUBLIC_TARGET_LIMIT` apps (default 1); one manual ping per minute |

Free users see an **Ask for trusted access** link, which emails the first admin address. Removing someone's trusted access keeps their existing apps running, but they can't add new ones above the free limit.

## Project layout

```
src/lib/platforms.ts                 every platform: tabs, form fields, copy, intervals
src/lib/api.ts                       all data access from the browser
src/pages/Dashboard.tsx              tabbed dashboard
src/components/TargetDialog.tsx      add/edit form (fields come from platforms.ts)
src/components/TargetRow.tsx         one app row + pulse strip
src/components/AdminPanel.tsx        trusted users + everyone who signed up
src/components/PlanBanner.tsx        free-account limit + "ask for trusted access"
src/components/landing/              hero lamps demo + ember mouse follower
src/lib/brand.ts                     name, tagline, author, repo link (fill in repoUrl)
public/brand/                        logo files (SVG + PNG); public/og.png is the link preview
supabase/functions/keepalive/        the only server code
supabase/migrations/                 tables + RLS
scripts/wake_browser.py              Playwright waker for Streamlit / Hugging Face
.github/workflows/keepalive.yml      the schedule
```

To add a platform, add an entry to `src/lib/platforms.ts`, the same id to `PLATFORMS` in the edge function, and to the `platform` check in the migration.

---

## Setup

You need: a Supabase project, a Google Cloud project (for OAuth), a Vercel account and this repo on GitHub.

### 1. Database

Run the migrations, either with the CLI:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

or by pasting every file from `supabase/migrations/` into **SQL Editor** (oldest first).
Your existing Supabase projects are copied into the new `targets` table automatically. Each one shows "Add a table name" in the dashboard: click **Edit** and enter one table.

### 2. Edge function secrets and deploy

```bash
npx supabase secrets set \
  ENCRYPTION_KEY="$(openssl rand -base64 32)" \
  CRON_SECRET="$(openssl rand -hex 32)" \
  ADMIN_EMAILS="you@gmail.com"

npx supabase functions deploy keepalive
```

- `ENCRYPTION_KEY` encrypts every stored key. **Don't change it later**, or saved keys can't be decrypted (you would have to re-enter them).
- `CRON_SECRET`: copy the value. GitHub needs it in step 5 (`npx supabase secrets list` shows only a hash, so save it when you create it).
- `ADMIN_EMAILS` (comma-separated): who gets the **Admin** tab. Use the email you sign in with.
- `PUBLIC_TARGET_LIMIT` (optional, default `1`): how many apps a free account can keep awake.

### 3. Google sign-in

1. Google Cloud Console → **APIs & Services → Credentials → Create credentials → OAuth client ID** → *Web application*.
2. Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
3. Supabase → **Authentication → Sign In / Providers → Google**: enable it and paste the client ID and secret.
4. In Google Cloud, **Google Auth Platform → Audience → Publish app**, so anyone can sign in (not only test users). KeepAlive only asks for name and email, so Google doesn't need to review it.
5. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://your-app.vercel.app`
   - Redirect URLs: `https://your-app.vercel.app/**` and `http://localhost:8080/**`

### 4. Vercel

Import the repo, then in **Settings → Environment Variables** add (both are public by design):

```
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   (or the legacy anon key)
```

`vercel.json` already handles page refreshes on `/dashboard` and adds basic security headers.

### 5. GitHub Actions

Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
| --- | --- |
| `KEEPALIVE_URL` | `https://<your-project-ref>.supabase.co/functions/v1/keepalive` |
| `CRON_SECRET` | the value from step 2 |

Then **Actions → Keep alive → Run workflow** to test it once.

**Two GitHub limits to know about:**
- **Minutes:** a 10-minute schedule is about 4,300 runs a month. Public repos have unlimited Actions minutes; private repos get 2,000 free minutes, which this schedule exceeds. Keep the repo public (no secrets live in the code), or change the cron to `0 * * * *` (hourly). Hourly is still enough for Supabase, Streamlit and Hugging Face, but not for Render or Railway.
- **Inactivity:** GitHub turns off scheduled workflows in public repos after 60 days without commits. Push a commit now and then, or re-enable the workflow when GitHub emails you.

### Optional: more precise timing for Render with pg_cron

GitHub cron can run a few minutes late. If a Render service still falls asleep, let Supabase call the function every 5 minutes instead (free, and it doesn't use any Actions minutes). Keep the GitHub workflow for the Streamlit/HF browser job.

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('keepalive-http', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/keepalive',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 150000
  );
$$);
```

---

## Security

- **Keys are encrypted** with AES-256-GCM in the edge function before they reach the database. They are stored in `target_secrets`, which has RLS enabled and no policies, so the browser can never read it, not even your own rows.
- **The browser only has public values**: the project URL and the anon/publishable key. All data is protected by Row Level Security.
- **Sign-in** uses Supabase Auth (Google OAuth or email + password). The edge function checks the user's JWT on every request.
- **Open to everyone, with limits:** free accounts can keep 1 app awake and use "Ping now" once a minute. The browser job visits at most 12 apps per run, so one busy run can't time out.
- **GitHub Actions** authenticates with `CRON_SECRET` in a header, compared in constant time. Without it, the scheduled actions return 401.
- `.env` is now git-ignored. If it was committed before, run `git rm --cached .env`. It only contains public values, so nothing needs to be rotated.

## Local development

```bash
cp .env.example .env    # fill in your values
npm install
npm run dev             # http://localhost:8080
```
