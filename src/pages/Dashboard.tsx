import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TargetRow } from '@/components/TargetRow';
import { TargetDialog } from '@/components/TargetDialog';
import { PlanBanner } from '@/components/PlanBanner';
import { AdminPanel } from '@/components/AdminPanel';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { PLATFORMS, platformById, type Platform } from '@/lib/platforms';
import { deleteTarget, getAccount, loadTargets, pingNow, setActive, type Target } from '@/lib/api';

type DialogState = { platform: Platform; target?: Target } | null;

export const Dashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<DialogState>(null);

  const tab = params.get('tab') ?? 'all';

  useEffect(() => {
    if (!authLoading && !user) navigate('/login');
  }, [user, authLoading, navigate]);

  const { data: targets = [], isLoading } = useQuery({
    queryKey: ['targets', user?.id],
    queryFn: loadTargets,
    enabled: !!user,
    refetchInterval: 60_000,
  });

  // Access level: free accounts have an app limit, the admin gets the Admin tab.
  const { data: account } = useQuery({ queryKey: ['account', user?.id], queryFn: getAccount, enabled: !!user });
  const atLimit = !!account && account.limit !== null && account.used >= account.limit;
  const limitHint = atLimit ? 'Free accounts are limited. Ask for trusted access to add more.' : undefined;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['targets'] });
    queryClient.invalidateQueries({ queryKey: ['account'] });
  };

  const fail = (title: string) => (err: unknown) =>
    toast({ title, description: (err as Error).message, variant: 'destructive' });

  const runPing = async (t: Target) => {
    try {
      const r = await pingNow(t.id);
      toast(
        r.status === 'success'
          ? { title: `${t.name} is awake`, description: `Answered in ${r.latency_ms} ms.` }
          : { title: `${t.name} did not answer`, description: r.message ?? undefined, variant: 'destructive' },
      );
    } catch (err) {
      fail('Ping failed')(err);
    }
    refresh();
  };

  const onSaved = async (id: string, isNew: boolean) => {
    refresh();
    const platform = dialog?.platform;
    toast({ title: isNew ? 'App added' : 'Changes saved' });
    // Check a new HTTP app right away so its status shows without waiting for the schedule.
    if (isNew && platform?.method === 'http') {
      await pingNow(id).catch(() => undefined);
      refresh();
    }
  };

  if (authLoading || (user && isLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const awake = targets.filter((t) => t.is_active && t.last_status === 'success').length;
  const failing = targets.filter((t) => t.is_active && t.last_status === 'error').length;
  const countFor = (id: string) => targets.filter((t) => t.platform === id).length;

  const renderList = (list: typeof targets, showPlatform: boolean) => (
    <ul className="divide-y rounded-lg border bg-card">
      {list.map((t) => (
        <TargetRow
          key={t.id}
          target={t}
          showPlatform={showPlatform}
          onPing={() => runPing(t)}
          onEdit={() => setDialog({ platform: platformById(t.platform), target: t })}
          onToggle={() => setActive(t.id, !t.is_active).then(refresh, fail('Could not update'))}
          onDelete={() => deleteTarget(t.id).then(refresh, fail('Could not delete'))}
        />
      ))}
    </ul>
  );

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8">
        <Tabs value={tab} onValueChange={(v) => setParams(v === 'all' ? {} : { tab: v })}>
          <div className="-mx-4 overflow-x-auto border-b px-4">
            <TabsList className="h-auto gap-1 rounded-none bg-transparent p-0">
              <Tab value="all" label="Overview" count={targets.length} />
              {PLATFORMS.map((p) => (
                <Tab key={p.id} value={p.id} label={p.name} count={countFor(p.id)} color={p.color} />
              ))}
              {account?.role === 'admin' && <Tab value="admin" label="Admin" count={0} />}
            </TabsList>
          </div>

          {account && <PlanBanner account={account} />}

          {/* Overview */}
          <TabsContent value="all" className="mt-6">
            {targets.length === 0 ? (
              <div className="rounded-lg border bg-card p-6">
                <h2 className="font-semibold">Add your first app</h2>
                <p className="mt-1 text-sm text-muted-foreground">Pick where it is hosted.</p>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PLATFORMS.map((p) => (
                    <Button key={p.id} variant="outline" className="justify-start" disabled={atLimit} onClick={() => setDialog({ platform: p })}>
                      <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                      {p.name}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <p className="mb-4 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{awake}</span> awake
                  {failing > 0 && (
                    <>
                      , <span className="font-medium text-destructive">{failing}</span> not answering
                    </>
                  )}
                  . Checks run from GitHub Actions every 10 minutes.
                </p>
                {renderList(targets, true)}
              </>
            )}
          </TabsContent>

          {/* One tab per platform */}
          {PLATFORMS.map((p) => {
            const list = targets.filter((t) => t.platform === p.id);
            return (
              <TabsContent key={p.id} value={p.id} className="mt-6">
                <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="max-w-xl">
                    <h2 className="text-lg font-semibold">{p.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{p.about}</p>
                  </div>
                  <Button className="shrink-0" disabled={atLimit} title={limitHint} onClick={() => setDialog({ platform: p })}>
                    <Plus />
                    Add {p.name === 'Other' ? 'URL' : 'app'}
                  </Button>
                </div>
                {list.length ? (
                  renderList(list, false)
                ) : (
                  <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
                    No {p.name === 'Other' ? 'URLs' : `${p.name} apps`} yet. Add one and it will be checked{' '}
                    {p.method === 'browser' ? 'in a real browser' : 'right away'}.
                  </p>
                )}
              </TabsContent>
            );
          })}
          {account?.role === 'admin' && (
            <TabsContent value="admin" className="mt-6">
              <AdminPanel />
            </TabsContent>
          )}
        </Tabs>
      </main>

      {dialog && (
        <TargetDialog
          open
          platform={dialog.platform}
          target={dialog.target}
          onOpenChange={(open) => !open && setDialog(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
};

const Tab = ({ value, label, count, color }: { value: string; label: string; count: number; color?: string }) => (
  <TabsTrigger
    value={value}
    className="relative gap-2 rounded-none border-b-2 border-transparent px-3 pb-3 pt-2 text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
  >
    {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
    {label}
    {count > 0 && <span className="text-xs text-muted-foreground">{count}</span>}
  </TabsTrigger>
);
