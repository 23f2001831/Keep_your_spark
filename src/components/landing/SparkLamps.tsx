import { useEffect, useRef, useState } from 'react';
import { PLATFORMS } from '@/lib/platforms';

// Seconds for each lamp to go dark in the demo. Same order as the real sleep timers:
// Render sleeps fastest, Supabase slowest.
const FALL_ASLEEP_SECONDS: Record<string, number> = { render: 6, railway: 7, streamlit: 10, huggingface: 14, supabase: 18 };
const LAMPS = PLATFORMS.filter((p) => p.id !== 'custom');
const TICK_MS = 100;
const SPARK_EVERY_MS = 1500;
const SPARK_TRAVEL_MS = 600;

const statusOf = (b: number) => (b > 0.55 ? 'awake' : b > 0.2 ? 'drowsy' : 'asleep');

/**
 * Hero demo: one lamp per platform, dimming at its own speed.
 * A spark runs along the wire to whichever lamp is sleepiest and re-lights it.
 * Hovering or tapping a lamp re-lights it too.
 */
export const SparkLamps = () => {
  const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [brightness, setBrightness] = useState(() => LAMPS.map(() => 0.5 + Math.random() * 0.5));
  const [sparkAt, setSparkAt] = useState(0);
  const [flash, setFlash] = useState<number | null>(null);
  const latest = useRef(brightness);
  latest.current = brightness;

  const wake = (i: number) => {
    setBrightness((b) => b.map((v, j) => (j === i ? 1 : v)));
    setFlash(i);
    setTimeout(() => setFlash((f) => (f === i ? null : f)), 500);
  };

  useEffect(() => {
    if (calm) {
      setBrightness(LAMPS.map(() => 1));
      return;
    }
    // Every lamp dims a little each tick.
    const dim = setInterval(() => {
      setBrightness((b) =>
        b.map((v, i) => Math.max(0, v - TICK_MS / 1000 / FALL_ASLEEP_SECONDS[LAMPS[i].id])),
      );
    }, TICK_MS);
    // The spark travels to the sleepiest lamp, then wakes it.
    const spark = setInterval(() => {
      const b = latest.current;
      const target = b.indexOf(Math.min(...b));
      setSparkAt(target);
      setTimeout(() => wake(target), SPARK_TRAVEL_MS);
    }, SPARK_EVERY_MS);
    return () => {
      clearInterval(dim);
      clearInterval(spark);
    };
  }, [calm]);

  const centre = (i: number) => `${((i + 0.5) / LAMPS.length) * 100}%`;

  return (
    <div className="relative select-none">
      {/* The wire, through the lamp centres */}
      <div
        className="absolute top-8 h-px bg-white/15 sm:top-9"
        style={{ left: centre(0), right: centre(0) }}
      />
      {/* The spark */}
      {!calm && (
        <div
          className="absolute top-8 z-10 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full spark-gradient shadow-[0_0_14px_4px_rgba(255,140,40,0.7)] sm:top-9"
          style={{ left: centre(sparkAt), transition: `left ${SPARK_TRAVEL_MS}ms cubic-bezier(.6,0,.3,1)` }}
        />
      )}

      <ul className="relative grid" style={{ gridTemplateColumns: `repeat(${LAMPS.length}, minmax(0, 1fr))` }}>
        {LAMPS.map((p, i) => {
          const b = brightness[i];
          const status = statusOf(b);
          return (
            <li key={p.id} className="flex flex-col items-center text-center">
              <button
                type="button"
                onMouseEnter={() => wake(i)}
                onClick={() => wake(i)}
                aria-label={`Wake ${p.name}`}
                className="relative grid h-16 w-16 place-items-center rounded-full border border-white/10 transition-transform duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark sm:h-[72px] sm:w-[72px]"
                style={{
                  background: `radial-gradient(circle at 50% 40%, ${p.color}${alpha(0.25 + b * 0.75)}, #0E1426 72%)`,
                  boxShadow: `0 0 ${8 + b * 40}px ${b * 6}px ${p.color}${alpha(b * 0.45)}`,
                  transform: flash === i ? 'scale(1.08)' : 'scale(1)',
                }}
              >
                {status === 'asleep' && <span className="font-display text-sm italic text-white/50">z z</span>}
              </button>
              <span className="mt-3 text-xs font-medium text-white sm:text-sm">{p.name}</span>
              <span
                className={`text-[11px] sm:text-xs ${
                  status === 'awake' ? 'text-spark-gold' : status === 'drowsy' ? 'text-white/60' : 'text-white/35'
                }`}
              >
                {status}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// Two-digit hex alpha for "#RRGGBB" colours.
const alpha = (a: number) =>
  Math.round(Math.min(1, Math.max(0, a)) * 255)
    .toString(16)
    .padStart(2, '0');
