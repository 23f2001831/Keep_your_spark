import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Navbar } from '@/components/Navbar';
import { PLATFORMS, formatInterval } from '@/lib/platforms';

export const Landing = () => (
  <div className="min-h-screen">
    <Navbar />

    <main className="mx-auto max-w-4xl px-4 py-16 sm:py-24">
      <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
        Keep your free deployments awake.
      </h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">
        Free tiers put your apps to sleep when nobody visits. KeepAlive visits them for you on a schedule, from GitHub
        Actions, so your models and databases are ready when someone opens them.
      </p>
      <Button size="lg" className="mt-8" asChild>
        <Link to="/login">Try it free</Link>
      </Button>
      <p className="mt-3 text-sm text-muted-foreground">
        Anyone can keep one app awake for free. Need more? Ask for trusted access from your dashboard.
      </p>

      {/* The real reason this app exists: each platform's sleep rule, and what we do about it. */}
      <div className="mt-16 overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-secondary/60 text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Platform</th>
              <th className="px-4 py-3 font-medium">Sleeps after</th>
              <th className="hidden px-4 py-3 font-medium sm:table-cell">We check every</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {PLATFORMS.filter((p) => p.id !== 'custom').map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
                  {p.name}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{p.sleepsAfter}</td>
                <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                  {formatInterval(p.defaultInterval)}
                  {p.method === 'browser' && ' (in a real browser)'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  </div>
);
