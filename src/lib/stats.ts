import { formatDistanceToNowStrict } from 'date-fns';
import type { Ping, Target } from './api';

type WithPings = Target & { pings: Ping[] };

/** Share of recent checks that succeeded, e.g. 97. Null when there is no history yet. */
export function uptime(pings: Ping[]) {
  if (!pings.length) return null;
  return Math.round((pings.filter((p) => p.status === 'success').length / pings.length) * 100);
}

/** When the scheduler will next pick this app up (it runs every 10 minutes, so this is approximate). */
export function nextCheck(t: Target) {
  if (!t.is_active) return null;
  if (!t.last_ping_at) return Date.now();
  return Date.parse(t.last_ping_at) + t.interval_minutes * 60_000;
}

export function formatNext(at: number | null) {
  if (at === null) return '—';
  return at <= Date.now() + 60_000 ? 'any minute' : `in ${formatDistanceToNowStrict(at)}`;
}

/** Numbers for the overview strip. */
export function summarize(targets: WithPings[]) {
  const active = targets.filter((t) => t.is_active);
  const latencies = active
    .filter((t) => t.last_status === 'success' && t.last_latency_ms !== null)
    .map((t) => t.last_latency_ms as number);
  const next = active.map(nextCheck).filter((n): n is number => n !== null);

  return {
    awake: active.filter((t) => t.last_status === 'success').length,
    active: active.length,
    failing: active.filter((t) => t.last_status === 'error').length,
    avgLatency: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null,
    nextCheck: next.length ? Math.min(...next) : null,
  };
}
