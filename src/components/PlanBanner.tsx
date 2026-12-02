import type { Account } from '@/lib/api';

/** Free accounts see their limit and how to get more. Trusted and admin accounts see nothing. */
export const PlanBanner = ({ account }: { account: Account }) => {
  if (account.limit === null) return null;

  const apps = account.limit === 1 ? '1 app' : `${account.limit} apps`;
  const subject = encodeURIComponent('KeepAlive: trusted access');
  const body = encodeURIComponent(`Hi! I'd like trusted access for ${account.email}.`);

  return (
    <div className="mt-6 flex flex-col gap-1 rounded-lg border bg-card px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span>
        <span className="font-medium">Free account:</span>{' '}
        <span className="text-muted-foreground">
          you can keep {apps} awake ({account.used} in use).
        </span>
      </span>
      {account.contact && (
        <a
          href={`mailto:${account.contact}?subject=${subject}&body=${body}`}
          className="font-medium text-primary hover:underline"
        >
          Ask for trusted access
        </a>
      )}
    </div>
  );
};
