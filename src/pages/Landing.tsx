import { Link } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import { LogoMark } from '@/components/Logo';
import { EmberCursor } from '@/components/landing/EmberCursor';
import { SparkLamps } from '@/components/landing/SparkLamps';
import { PLATFORMS, formatInterval } from '@/lib/platforms';
import { BRAND } from '@/lib/brand';

const STEPS = [
  {
    title: 'Add your app',
    body: 'Pick where it is hosted and paste its link. Database keys are encrypted before they are stored.',
  },
  {
    title: 'We check in on schedule',
    body: 'GitHub Actions pings Render, Railway and Supabase, and opens Streamlit and Hugging Face apps in a real browser.',
  },
  {
    title: 'It never goes cold',
    body: 'Every check shows up as a bar in your dashboard. The cold start happens on our visit, not your visitor’s.',
  },
];

export const Landing = () => (
  <div className="min-h-screen">
    <EmberCursor />

    {/* Hero: night, because that is when apps fall asleep */}
    <section className="relative overflow-hidden bg-night text-white">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, #FF6A1F, transparent)' }}
      />
      <Navbar transparent />

      <div className="relative mx-auto max-w-5xl px-4 pb-20 pt-14 sm:pt-20">
        <h1 className="max-w-3xl font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          Free apps fall asleep.
          <br />
          Keep their spark.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/70">
          {BRAND.name} visits your Streamlit models, Render APIs and Supabase databases on a schedule, so the next
          person who opens them never meets a sleeping app.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            to="/login"
            className="rounded-lg spark-gradient px-5 py-3 font-semibold text-night shadow-[0_8px_30px_-6px_rgba(255,106,31,0.6)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Try it free
          </Link>
          <a
            href="#how"
            className="rounded-lg px-5 py-3 font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark"
          >
            How it works
          </a>
        </div>

        <div className="mt-16 rounded-2xl border border-white/10 bg-white/[0.03] px-2 pb-6 pt-8 sm:px-6">
          <SparkLamps />
          <p className="mt-6 text-center text-xs text-white/45">
            Each lamp dims at the speed its platform falls asleep. The spark visits the sleepiest one. Hover or tap a lamp to wake it yourself.
          </p>
        </div>
      </div>
    </section>

    {/* How it works: a real sequence, so it is numbered */}
    <section id="how" className="mx-auto max-w-5xl scroll-mt-8 px-4 py-20">
      <h2 className="font-display text-3xl font-semibold tracking-tight">How it works</h2>
      <ol className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-night font-display text-sm font-semibold text-spark-gold">
              {i + 1}
            </span>
            <h3 className="mt-4 font-semibold">{s.title}</h3>
            <p className="mt-2 text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>

    {/* The facts that make the app necessary */}
    <section className="border-y bg-card">
      <div className="mx-auto max-w-5xl px-4 py-20">
        <h2 className="font-display text-3xl font-semibold tracking-tight">When each platform falls asleep</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          And how often we visit, so it never gets there.
        </p>
        <div className="mt-8 divide-y rounded-xl border">
          {PLATFORMS.filter((p) => p.id !== 'custom').map((p) => (
            <div key={p.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-[180px_1fr_auto] sm:items-center">
              <span className="flex items-center gap-2.5 font-medium">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                {p.name}
              </span>
              <span className="order-3 col-span-2 text-sm text-muted-foreground sm:order-none sm:col-span-1">
                Sleeps after {p.sleepsAfter}
              </span>
              <span className="text-right text-sm font-medium">
                every {formatInterval(p.defaultInterval)}
                {p.method === 'browser' && <span className="block text-xs font-normal text-muted-foreground">in a real browser</span>}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Access */}
    <section className="mx-auto max-w-5xl px-4 py-20">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-6">
          <h3 className="font-display text-xl font-semibold">Free</h3>
          <p className="mt-2 text-muted-foreground">Sign in with Google and keep one app awake. No card, no setup.</p>
        </div>
        <div className="rounded-xl bg-night p-6 text-white">
          <h3 className="font-display text-xl font-semibold">Trusted</h3>
          <p className="mt-2 text-white/70">
            Keep as many apps awake as you need. Ask for access from your dashboard and it is added by hand.
          </p>
        </div>
      </div>
      <div className="mt-10 flex justify-center">
        <Link
          to="/login"
          className="rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark"
        >
          Keep my first app awake
        </Link>
      </div>
    </section>

    <footer className="border-t">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <LogoMark className="h-5 w-5 text-foreground" />
          Made by {BRAND.author}
        </span>
        {BRAND.repoUrl && (
          <a href={BRAND.repoUrl} target="_blank" rel="noreferrer" className="hover:text-foreground">
            Open source on GitHub
          </a>
        )}
      </div>
    </footer>
  </div>
);
