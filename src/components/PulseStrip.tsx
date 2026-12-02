import type { Ping } from '@/lib/api';

const SLOTS = 30;

/** Recent pings as a heartbeat: one bar per ping, taller = slower, red = failed. */
export const PulseStrip = ({ pings }: { pings: Ping[] }) => {
  const empty = Math.max(0, SLOTS - pings.length);

  return (
    <div className="flex h-6 items-end gap-[2px]" aria-label={`${pings.filter((p) => p.status === 'success').length} of ${pings.length} recent pings succeeded`}>
      {Array.from({ length: empty }, (_, i) => (
        <span key={`e${i}`} className="h-1 w-1.5 rounded-sm bg-border" />
      ))}
      {pings.map((p, i) => {
        const failed = p.status === 'error';
        return (
          <span
            key={i}
            title={`${new Date(p.created_at).toLocaleString()} — ${failed ? 'failed' : `${p.latency_ms ?? '?'} ms`}`}
            className={`w-1.5 rounded-sm ${failed ? 'bg-destructive' : 'bg-success'}`}
            style={{ height: failed ? '100%' : barHeight(p.latency_ms) }}
          />
        );
      })}
    </div>
  );
};

// 50 ms → short bar, 30 s → full bar (log scale so cold starts don't flatten everything else)
function barHeight(ms: number | null) {
  if (!ms) return '35%';
  const t = (Math.log10(Math.max(ms, 50)) - Math.log10(50)) / (Math.log10(30_000) - Math.log10(50));
  return `${Math.round(35 + Math.min(t, 1) * 65)}%`;
}
