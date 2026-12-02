import { formatNext, summarize } from '@/lib/stats';
import type { Ping, Target } from '@/lib/api';

/** Four numbers at the top of the overview: the state of everything at a glance. */
export const SummaryStrip = ({ targets }: { targets: (Target & { pings: Ping[] })[] }) => {
  const s = summarize(targets);
  const ms = s.avgLatency === null ? '—' : s.avgLatency < 1000 ? `${s.avgLatency} ms` : `${(s.avgLatency / 1000).toFixed(1)} s`;

  const items = [
    { label: 'Awake', value: `${s.awake} of ${s.active}`, tone: s.active && s.awake === s.active ? 'text-success' : '' },
    { label: 'Not answering', value: String(s.failing), tone: s.failing ? 'text-destructive' : '' },
    { label: 'Average response', value: ms, tone: '' },
    { label: 'Next check', value: formatNext(s.nextCheck), tone: '' },
  ];

  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card sm:grid-cols-4">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={`px-5 py-4 ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t sm:border-t-0' : ''} ${i === 2 ? 'sm:border-l' : ''}`}
        >
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className={`mt-1 font-display text-2xl font-semibold tracking-tight ${item.tone}`}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
};
