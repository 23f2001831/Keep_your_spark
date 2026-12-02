import { supabase } from '@/integrations/supabase/client';
import type { PlatformId } from './platforms';

export interface Target {
  id: string;
  platform: PlatformId;
  name: string;
  url: string;
  path: string | null;
  interval_minutes: number;
  is_active: boolean;
  has_secret: boolean;
  last_ping_at: string | null;
  last_status: 'success' | 'error' | null;
  last_latency_ms: number | null;
  last_message: string | null;
}

export interface Ping {
  status: 'success' | 'error';
  latency_ms: number | null;
  created_at: string;
}

export interface TargetInput {
  id?: string;
  platform: PlatformId;
  name: string;
  url: string;
  path: string;
  secret: string;
  interval_minutes: number;
}

const HISTORY = 30; // pings shown in each row's pulse strip

/** Targets plus their latest pings. Reads go straight to the database (protected by RLS). */
export async function loadTargets() {
  const { data, error } = await supabase.from('targets').select('*').order('created_at');
  if (error) throw error;
  const targets = data as Target[];

  const history = await Promise.all(
    targets.map((t) =>
      supabase
        .from('pings')
        .select('status, latency_ms, created_at')
        .eq('target_id', t.id)
        .order('created_at', { ascending: false })
        .limit(HISTORY),
    ),
  );

  return targets.map((t, i) => ({ ...t, pings: ((history[i].data ?? []) as Ping[]).reverse() }));
}

/** Writes that involve secrets go through the edge function, which encrypts them. */
async function callFunction<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('keepalive', { body });
  if (error) {
    let message = error.message;
    try {
      message = (await error.context.json()).error ?? message;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  return data as T;
}

export const saveTarget = (input: TargetInput) => callFunction<{ id: string }>({ action: 'save', ...input });

export const pingNow = (id: string) =>
  callFunction<{ status: string; latency_ms: number; message: string | null }>({ action: 'ping', id });

export async function setActive(id: string, is_active: boolean) {
  const { error } = await supabase.from('targets').update({ is_active }).eq('id', id);
  if (error) throw error;
}

export async function deleteTarget(id: string) {
  const { error } = await supabase.from('targets').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Access level ----------

export type Role = 'admin' | 'trusted' | 'public';

export interface Account {
  email: string;
  role: Role;
  limit: number | null; // null = no limit
  used: number;
  contact: string | null; // where free users ask for trusted access
}

export const getAccount = () => callFunction<Account>({ action: 'me' });

// ---------- Admin panel ----------

export interface AdminData {
  trusted: { email: string; note: string | null; added_at: string }[];
  users: { email: string; role: Role; apps: number; signed_up_at: string; last_sign_in_at: string | null }[];
}

export const adminList = () => callFunction<AdminData>({ action: 'admin-list' });
export const trustEmail = (email: string, note = '') => callFunction({ action: 'admin-trust', email, note });
export const untrustEmail = (email: string) => callFunction({ action: 'admin-untrust', email });
