import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNowStrict } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { adminList, trustEmail, untrustEmail, type Role } from '@/lib/api';

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', trusted: 'Trusted', public: 'Free' };

/** Admin only: give people unlimited apps, and see who has signed up. */
export const AdminPanel = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin'], queryFn: adminList, retry: 1 });
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await action();
      toast({ title: done });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      return true;
    } catch (err) {
      toast({ title: 'Could not update', description: (err as Error).message, variant: 'destructive' });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run('add', () => trustEmail(email, note), `${email.trim()} is now trusted`)) {
      setEmail('');
      setNote('');
    }
  };

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-card p-5 text-sm">
        <p className="font-medium text-destructive">Could not load the admin panel</p>
        <p className="mt-1 text-muted-foreground">{(error as Error).message}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (isLoading || !data) {
    return <Loader2 className="mx-auto mt-10 h-5 w-5 animate-spin text-muted-foreground" />;
  }

  return (
    <div className="space-y-8">
      {/* Add someone */}
      <section className="rounded-lg border bg-card p-5">
        <h2 className="font-semibold">Add a trusted user</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Trusted users can keep any number of apps awake. Everyone else gets the free limit.
        </p>
        <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="trust-email">Email</Label>
            <Input id="trust-email" type="email" required placeholder="friend@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="trust-note">Note (optional)</Label>
            <Input id="trust-note" maxLength={120} placeholder="College friend" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy === 'add'}>
            {busy === 'add' && <Loader2 className="animate-spin" />}
            Add trusted user
          </Button>
        </form>
      </section>

      {/* Trusted list */}
      <section>
        <h2 className="mb-3 font-semibold">Trusted users ({data.trusted.length})</h2>
        {data.trusted.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No trusted users yet. They can be added before they sign up.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {data.trusted.map((t) => (
              <li key={t.email} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-medium">{t.email}</div>
                  {t.note && <div className="truncate text-muted-foreground">{t.note}</div>}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy === t.email}
                  onClick={() => run(t.email, () => untrustEmail(t.email), `${t.email} is back on the free limit`)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Everyone */}
      <section>
        <h2 className="mb-3 font-semibold">Everyone who signed up ({data.users.length})</h2>
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-secondary/60 text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Email</th>
                <th className="px-4 py-2.5 font-medium">Access</th>
                <th className="px-4 py-2.5 font-medium">Apps</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Joined</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.users.map((u) => (
                <tr key={u.email}>
                  <td className="max-w-[220px] truncate px-4 py-2.5">{u.email}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{ROLE_LABEL[u.role]}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{u.apps}</td>
                  <td className="hidden px-4 py-2.5 text-muted-foreground sm:table-cell">
                    {formatDistanceToNowStrict(new Date(u.signed_up_at))} ago
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {u.role === 'public' && (
                      <Button variant="ghost" size="sm" disabled={busy === u.email} onClick={() => run(u.email, () => trustEmail(u.email), `${u.email} is now trusted`)}>
                        Trust
                      </Button>
                    )}
                    {u.role === 'trusted' && (
                      <Button variant="ghost" size="sm" disabled={busy === u.email} onClick={() => run(u.email, () => untrustEmail(u.email), `${u.email} is back on the free limit`)}>
                        Untrust
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
