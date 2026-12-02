// KeepAlive edge function — the only server code in the project.
//
// Called by the dashboard (signed-in user's token):
//   { action: "me" }                your access level and app limit
//   { action: "save", ...fields }   create or edit a target, encrypting its secret
//   { action: "ping", id }          ping one target right now
//
// Called by the admin panel (admin's token):
//   { action: "admin-list" }               trusted users + everyone who signed up
//   { action: "admin-trust", email, note } give someone unlimited apps
//   { action: "admin-untrust", email }     back to the free limit
//
// Called by GitHub Actions (x-cron-secret header):
//   { action: "run" }               ping every HTTP target that is due
//   { action: "due-browser" }       list Streamlit / Hugging Face apps that need a browser visit
//   { action: "report", results }   save the browser job's results

import { createClient } from 'npm:@supabase/supabase-js@2'

// ---------- Config ----------

const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''
const ENCRYPTION_KEY = Deno.env.get('ENCRYPTION_KEY') ?? ''
const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)
const PUBLIC_TARGET_LIMIT = Number(Deno.env.get('PUBLIC_TARGET_LIMIT') ?? 1) // apps per free account

const db = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
  auth: { persistSession: false },
})

// How each platform is kept awake. Must match src/lib/platforms.ts.
const PLATFORMS: Record<string, { method: 'http' | 'browser'; secretRequired?: boolean; pathRequired?: boolean }> = {
  supabase: { method: 'http', secretRequired: true },
  render: { method: 'http' },
  railway: { method: 'http' },
  custom: { method: 'http' },
  streamlit: { method: 'browser' },
  huggingface: { method: 'browser' },
}

const TIMEOUT_MS = 45_000 // Render/Railway cold starts can take ~a minute; we retry once
const SLACK_MS = 3 * 60_000 // GitHub cron drifts, so treat "almost due" as due
const KEEP_HISTORY_DAYS = 14
const BROWSER_BATCH = 12 // browser visits per run (~15 min worst case); the rest go in the next run
const PUBLIC_PING_COOLDOWN_MS = 60_000 // free accounts: one manual "Ping now" per minute

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

// ---------- Entry point ----------

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })

  try {
    const body = await req.json().catch(() => ({}))

    if (['run', 'due-browser', 'report'].includes(body.action)) {
      requireCronSecret(req)
      if (body.action === 'run') return json(await pingDueHttpTargets())
      if (body.action === 'due-browser') return json({ targets: await dueTargets('browser') })
      return json(await saveBrowserReports(body.results))
    }

    const user = await requireUser(req)
    if (body.action === 'me') return json(await describeAccount(user))
    if (body.action === 'save') return json(await saveTarget(user, body))
    if (body.action === 'ping') return json(await pingOne(user, body.id))

    if (body.action?.startsWith('admin-')) {
      if (user.role !== 'admin') throw new HttpError(403, 'Admins only')
      if (body.action === 'admin-list') return json(await adminList())
      if (body.action === 'admin-trust') return json(await trustEmail(body.email, body.note))
      if (body.action === 'admin-untrust') return json(await untrustEmail(body.email))
    }
    throw new HttpError(400, 'Unknown action')
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500
    if (status === 500) console.error(err)
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, status)
  }
})

// ---------- Auth ----------

function requireCronSecret(req: Request) {
  const given = req.headers.get('x-cron-secret') ?? ''
  if (!CRON_SECRET || !safeEqual(given, CRON_SECRET)) throw new HttpError(401, 'Invalid cron secret')
}

type Role = 'admin' | 'trusted' | 'public'
type User = { id: string; email: string; role: Role }

async function requireUser(req: Request): Promise<User> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data } = await db.auth.getUser(token)
  if (!data.user) throw new HttpError(401, 'Please sign in again')

  const email = (data.user.email ?? '').toLowerCase()
  return { id: data.user.id, email, role: await roleFor(email) }
}

async function roleFor(email: string): Promise<Role> {
  if (ADMIN_EMAILS.includes(email)) return 'admin'
  const { data } = await db.from('trusted_users').select('email').eq('email', email).maybeSingle()
  return data ? 'trusted' : 'public'
}

// ---------- Access level ----------

async function countTargets(userId: string) {
  const { data, error } = await db.from('targets').select('id').eq('user_id', userId)
  if (error) throw error
  return data.length
}

async function describeAccount(user: User) {
  return {
    email: user.email,
    role: user.role,
    limit: user.role === 'public' ? PUBLIC_TARGET_LIMIT : null, // null = no limit
    used: await countTargets(user.id),
    contact: ADMIN_EMAILS[0] ?? null, // where free users can ask for trusted access
  }
}

// ---------- Create / edit ----------

type Target = {
  id: string
  platform: string
  url: string
  path: string | null
  interval_minutes: number
  last_ping_at: string | null
  has_secret: boolean
}

async function saveTarget(user: User, input: Record<string, unknown>) {
  const platform = String(input.platform ?? '')
  const rules = PLATFORMS[platform]
  if (!rules) throw new HttpError(400, 'Unknown platform')

  const name = String(input.name ?? '').trim()
  if (!name || name.length > 80) throw new HttpError(400, 'Name must be 1–80 characters')

  const url = cleanUrl(String(input.url ?? ''))
  const path = String(input.path ?? '').trim() || null
  if (rules.pathRequired && !path) throw new HttpError(400, 'Path is required')
  if (platform === 'supabase' && path && !/^[A-Za-z0-9_]+$/.test(path)) {
    throw new HttpError(400, 'Table name can only contain letters, numbers and _')
  }

  const interval = Number(input.interval_minutes)
  if (!Number.isInteger(interval) || interval < 10 || interval > 10080) {
    throw new HttpError(400, 'Interval must be between 10 minutes and 7 days')
  }

  const secret = String(input.secret ?? '').trim()
  const id = input.id ? String(input.id) : null
  const row = { platform, name, url, path, interval_minutes: interval }

  let targetId: string
  if (id) {
    const existing = await getOwnedTarget(user.id, id)
    if (rules.secretRequired && !secret && !existing.has_secret) throw new HttpError(400, 'Key is required')
    const { error } = await db.from('targets').update(row).eq('id', id)
    if (error) throw error
    targetId = id
  } else {
    if (rules.secretRequired && !secret) throw new HttpError(400, 'Key is required')
    if (user.role === 'public' && (await countTargets(user.id)) >= PUBLIC_TARGET_LIMIT) {
      const apps = PUBLIC_TARGET_LIMIT === 1 ? '1 app' : `${PUBLIC_TARGET_LIMIT} apps`
      throw new HttpError(403, `Free accounts can keep ${apps} awake. Ask for trusted access to add more.`)
    }
    const { data, error } = await db.from('targets').insert({ ...row, user_id: user.id }).select('id').single()
    if (error) throw error
    targetId = data.id
  }

  if (secret) {
    const { error } = await db
      .from('target_secrets')
      .upsert({ target_id: targetId, secret_enc: await encrypt(secret) })
    if (error) throw error
    await db.from('targets').update({ has_secret: true }).eq('id', targetId)
  }

  return { id: targetId }
}

function cleanUrl(raw: string) {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new HttpError(400, 'Enter a full URL, like https://my-app.onrender.com')
  }
  if (url.protocol !== 'https:') throw new HttpError(400, 'URL must start with https://')
  return url.origin + url.pathname.replace(/\/+$/, '')
}

async function getOwnedTarget(userId: string, id: string) {
  const { data } = await db.from('targets').select('*').eq('id', id).eq('user_id', userId).maybeSingle()
  if (!data) throw new HttpError(404, 'Target not found')
  return data as Target
}

// ---------- Pinging ----------

async function pingOne(user: User, id: string) {
  const target = await getOwnedTarget(user.id, id)
  if (PLATFORMS[target.platform].method === 'browser') {
    throw new HttpError(400, 'This app is woken by the browser job in GitHub Actions')
  }
  // Stops a free account from turning "Ping now" into a request flood.
  if (user.role === 'public' && target.last_ping_at && Date.now() - Date.parse(target.last_ping_at) < PUBLIC_PING_COOLDOWN_MS) {
    throw new HttpError(429, 'Free accounts can ping once a minute. Try again shortly.')
  }
  const secrets = await loadSecrets([target])
  const result = await httpPing(target, secrets.get(target.id))
  await record(target.id, result)
  return result
}

async function pingDueHttpTargets() {
  const targets = await dueTargets('http')
  const secrets = await loadSecrets(targets)

  // Ping in parallel so the whole run stays under the edge function time limit.
  const results = await Promise.all(
    targets.map(async (t) => {
      const result = await httpPing(t, secrets.get(t.id))
      await record(t.id, result)
      return { id: t.id, ...result }
    }),
  )

  const cutoff = new Date(Date.now() - KEEP_HISTORY_DAYS * 86_400_000).toISOString()
  await db.from('pings').delete().lt('created_at', cutoff)

  return { pinged: results.length, failed: results.filter((r) => r.status === 'error').length, results }
}

async function dueTargets(method: 'http' | 'browser'): Promise<Target[]> {
  const { data, error } = await db
    .from('targets')
    .select('id, platform, url, path, interval_minutes, last_ping_at, has_secret')
    .eq('is_active', true)
  if (error) throw error

  const now = Date.now()
  const due = (data as Target[]).filter((t) => {
    if (PLATFORMS[t.platform]?.method !== method) return false
    if (!t.last_ping_at) return true
    return now - Date.parse(t.last_ping_at) >= t.interval_minutes * 60_000 - SLACK_MS
  })
  if (method === 'http') return due

  // Browser visits are slow, so send the longest-waiting apps first and cap the batch.
  const waited = (t: Target) => (t.last_ping_at ? Date.parse(t.last_ping_at) : 0)
  return due.sort((a, b) => waited(a) - waited(b)).slice(0, BROWSER_BATCH)
}

type PingResult = { status: 'success' | 'error'; http_status: number | null; latency_ms: number; message: string | null }

async function httpPing(t: Target, secret?: string): Promise<PingResult> {
  const { url, headers } = buildRequest(t, secret)
  let result = await fetchOnce(url, headers)

  // A sleeping Render/Railway service can answer 502/503 while it boots. Give it one more try.
  if (result.http_status && [502, 503, 504].includes(result.http_status)) {
    await new Promise((r) => setTimeout(r, 10_000))
    result = await fetchOnce(url, headers)
  }

  // Supabase must return 2xx: 401 means a wrong key, 404 means a wrong table name.
  if (t.platform === 'supabase' && result.http_status && result.http_status >= 400) {
    result.status = 'error'
    result.message = result.http_status === 404 ? 'Table not found (HTTP 404)' : `HTTP ${result.http_status}`
  }
  return result
}

function buildRequest(t: Target, secret?: string) {
  const headers: Record<string, string> = { 'User-Agent': 'KeepAlive/2 (+github actions)' }

  if (t.platform === 'supabase') {
    const key = secret ?? ''
    headers.apikey = key
    // Legacy anon keys are JWTs and also go in Authorization. New sb_publishable_ keys go in apikey only.
    if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`
    // Querying a real table touches the database. Without one, fall back to the auth health check.
    const url = t.path ? `${t.url}/rest/v1/${t.path}?select=*&limit=1` : `${t.url}/auth/v1/health`
    return { url, headers }
  }

  if (secret) headers.Authorization = `Bearer ${secret}`
  const path = t.path ? '/' + t.path.replace(/^\/+/, '') : ''
  return { url: t.url + path, headers }
}

async function fetchOnce(url: string, headers: Record<string, string>): Promise<PingResult> {
  const started = Date.now()
  try {
    const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) })
    await res.body?.cancel()
    // Any answer below 500 means the server is awake (even a 404 page).
    const ok = res.status < 500
    return {
      status: ok ? 'success' : 'error',
      http_status: res.status,
      latency_ms: Date.now() - started,
      message: ok ? null : `HTTP ${res.status}`,
    }
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError'
    return {
      status: 'error',
      http_status: null,
      latency_ms: Date.now() - started,
      message: timedOut ? `No response after ${TIMEOUT_MS / 1000}s` : String((err as Error).message ?? err),
    }
  }
}

async function record(targetId: string, r: PingResult) {
  const message = r.message?.slice(0, 300) ?? null
  await db.from('pings').insert({
    target_id: targetId,
    status: r.status,
    http_status: r.http_status,
    latency_ms: r.latency_ms,
    message,
  })
  await db
    .from('targets')
    .update({
      last_ping_at: new Date().toISOString(),
      last_status: r.status,
      last_latency_ms: r.latency_ms,
      last_message: message,
    })
    .eq('id', targetId)
}

// ---------- Browser job results ----------

async function saveBrowserReports(results: unknown) {
  if (!Array.isArray(results)) throw new HttpError(400, 'results must be a list')

  const ids = results.map((r) => String(r?.id ?? ''))
  const { data } = await db.from('targets').select('id, platform').in('id', ids)
  const browserIds = new Set((data ?? []).filter((t) => PLATFORMS[t.platform]?.method === 'browser').map((t) => t.id))

  let saved = 0
  for (const r of results) {
    if (!browserIds.has(r.id)) continue
    await record(r.id, {
      status: r.status === 'success' ? 'success' : 'error',
      http_status: null,
      latency_ms: Number(r.latency_ms) || 0,
      message: r.message ? String(r.message) : null,
    })
    saved++
  }
  return { saved }
}

// ---------- Admin panel ----------

async function adminList() {
  const [trusted, users, targets] = await Promise.all([
    db.from('trusted_users').select('email, note, added_at').order('added_at', { ascending: false }),
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    db.from('targets').select('user_id'),
  ])
  if (trusted.error) throw trusted.error
  if (users.error) throw users.error

  const trustedEmails = new Set(trusted.data.map((t) => t.email))
  const apps: Record<string, number> = {}
  for (const t of targets.data ?? []) apps[t.user_id] = (apps[t.user_id] ?? 0) + 1

  const people = users.data.users
    .map((u) => {
      const email = (u.email ?? '').toLowerCase()
      const role: Role = ADMIN_EMAILS.includes(email) ? 'admin' : trustedEmails.has(email) ? 'trusted' : 'public'
      return { email, role, apps: apps[u.id] ?? 0, signed_up_at: u.created_at, last_sign_in_at: u.last_sign_in_at ?? null }
    })
    .sort((a, b) => Date.parse(b.signed_up_at) - Date.parse(a.signed_up_at))

  return { trusted: trusted.data, users: people }
}

function cleanEmail(raw: unknown) {
  const email = String(raw ?? '').trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address')
  return email
}

async function trustEmail(rawEmail: unknown, rawNote: unknown) {
  const email = cleanEmail(rawEmail)
  const note = String(rawNote ?? '').trim().slice(0, 120) || null
  const { error } = await db.from('trusted_users').upsert({ email, note })
  if (error) throw error
  return { email, role: 'trusted' }
}

async function untrustEmail(rawEmail: unknown) {
  const email = cleanEmail(rawEmail)
  const { error } = await db.from('trusted_users').delete().eq('email', email)
  if (error) throw error
  return { email, role: 'public' }
}

// ---------- Secrets (AES-256-GCM) ----------

async function loadSecrets(targets: Target[]) {
  const map = new Map<string, string>()
  const ids = targets.filter((t) => t.has_secret).map((t) => t.id)
  if (!ids.length) return map

  const { data, error } = await db.from('target_secrets').select('target_id, secret_enc').in('target_id', ids)
  if (error) throw error

  for (const row of data) {
    map.set(row.target_id, await decrypt(row.secret_enc))
    // Keys copied from the old projects table are still plain text: encrypt them now.
    if (!row.secret_enc.startsWith('v1:')) {
      await db.from('target_secrets').update({ secret_enc: await encrypt(map.get(row.target_id)!) }).eq('target_id', row.target_id)
    }
  }
  return map
}

let cachedKey: CryptoKey | null = null
async function aesKey() {
  if (cachedKey) return cachedKey
  const raw = fromBase64(ENCRYPTION_KEY)
  if (raw.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 random bytes, base64-encoded')
  cachedKey = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
  return cachedKey
}

async function encrypt(plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(), new TextEncoder().encode(plain))
  return `v1:${toBase64(iv)}:${toBase64(new Uint8Array(data))}`
}

async function decrypt(stored: string) {
  if (!stored.startsWith('v1:')) return stored
  const [, iv, data] = stored.split(':')
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, await aesKey(), fromBase64(data))
  return new TextDecoder().decode(plain)
}

// ---------- Helpers ----------

function serverKey() {
  // New projects expose sb_secret_ keys as JSON; older ones still have the legacy service_role key.
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
    if (key) return key as string
  } catch { /* fall through */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}
