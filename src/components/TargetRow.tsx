import { useState } from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Loader2, MoreHorizontal } from 'lucide-react';
import { PulseStrip } from './PulseStrip';
import { formatInterval, platformById } from '@/lib/platforms';
import { formatNext, nextCheck, uptime } from '@/lib/stats';
import type { Ping, Target } from '@/lib/api';

interface Props {
  target: Target & { pings: Ping[] };
  showPlatform: boolean;
  onPing: () => Promise<void>;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}

export const TargetRow = ({ target: t, showPlatform, onPing, onEdit, onToggle, onDelete }: Props) => {
  const platform = platformById(t.platform);
  const [pinging, setPinging] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const ping = async () => {
    setPinging(true);
    await onPing();
    setPinging(false);
  };

  const status = !t.is_active ? 'paused' : t.last_status ?? 'waiting';
  const dot = { success: 'bg-success', error: 'bg-destructive', paused: 'bg-muted-foreground/40', waiting: 'bg-warning' }[status];
  const host = t.url.replace(/^https:\/\//, '');
  const needsTable = t.platform === 'supabase' && !t.path;

  return (
    <li className={`px-4 py-4 sm:px-5 ${t.is_active ? '' : 'opacity-60'}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} title={status} />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate font-medium">{t.name}</span>
            {showPlatform && (
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: platform.color }} />
                {platform.name}
              </span>
            )}
          </div>
          <a href={t.url} target="_blank" rel="noreferrer" className="block truncate text-sm text-muted-foreground hover:text-foreground hover:underline">
            {host}
            {t.path && t.platform !== 'supabase' ? `/${t.path.replace(/^\//, '')}` : ''}
          </a>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {platform.method === 'http' && t.is_active && (
            <Button variant="outline" size="sm" onClick={ping} disabled={pinging}>
              {pinging && <Loader2 className="animate-spin" />}
              Ping now
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={`Actions for ${t.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
              <DropdownMenuItem onSelect={onToggle}>{t.is_active ? 'Pause' : 'Resume'}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirmDelete(true)}>
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-[22px]">
        <PulseStrip pings={t.pings} />
        <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
          <span>Every {formatInterval(t.interval_minutes)}</span>
          <span>
            {t.last_ping_at ? `Checked ${formatDistanceToNowStrict(new Date(t.last_ping_at))} ago` : 'Not checked yet'}
          </span>
          {t.last_status === 'success' && t.last_latency_ms !== null && <span>{formatMs(t.last_latency_ms)}</span>}
          {uptime(t.pings) !== null && <span>{uptime(t.pings)}% up</span>}
          {t.is_active && <span>Next {formatNext(nextCheck(t))}</span>}
        </div>
      </div>

      {t.last_status === 'error' && t.last_message && (
        <p className="mt-2 pl-[22px] text-xs text-destructive">{t.last_message}</p>
      )}
      {t.last_status === 'success' && t.last_message && (
        <p className="mt-2 pl-[22px] text-xs text-muted-foreground">{t.last_message}</p>
      )}
      {needsTable && (
        <p className="mt-2 pl-[22px] text-xs text-warning">
          Add a table name (Edit) so each check queries the database.
        </p>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {t.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its saved key and ping history are deleted too. The app itself is not touched.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
};

const formatMs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
