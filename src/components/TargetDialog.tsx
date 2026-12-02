import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { formatInterval, type Platform } from '@/lib/platforms';
import { saveTarget, type Target } from '@/lib/api';

interface Props {
  platform: Platform;
  target?: Target; // present when editing
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (id: string, isNew: boolean) => void;
}

/** One form for every platform; the fields come from src/lib/platforms.ts. */
export const TargetDialog = ({ platform, target, open, onOpenChange, onSaved }: Props) => {
  const [values, setValues] = useState({ name: '', url: '', path: '', secret: '' });
  const [interval, setIntervalMinutes] = useState(platform.defaultInterval);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset the form whenever it opens.
  useEffect(() => {
    if (!open) return;
    setValues({ name: target?.name ?? '', url: target?.url ?? '', path: target?.path ?? '', secret: '' });
    setIntervalMinutes(target?.interval_minutes ?? platform.defaultInterval);
    setError(null);
  }, [open, target, platform]);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { id } = await saveTarget({ id: target?.id, platform: platform.id, interval_minutes: interval, ...values });
      onSaved(id, !target);
      onOpenChange(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const intervals = Array.from(new Set([...platform.intervals, interval])).sort((a, b) => a - b);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{target ? `Edit ${target.name}` : `Add ${platform.name} app`}</DialogTitle>
          <DialogDescription>{platform.about}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <FormField id="name" label="Name">
            <Input id="name" required maxLength={80} placeholder="My app" value={values.name} onChange={set('name')} />
          </FormField>

          {platform.fields.map((field) => {
            const keepSecret = field.name === 'secret' && target?.has_secret;
            return (
              <FormField key={field.name} id={field.name} label={field.label} hint={field.hint}>
                <Input
                  id={field.name}
                  type={field.name === 'secret' ? 'password' : field.name === 'url' ? 'url' : 'text'}
                  autoComplete="off"
                  required={field.required && !keepSecret}
                  placeholder={keepSecret ? 'Saved. Leave blank to keep it.' : field.placeholder}
                  value={values[field.name]}
                  onChange={set(field.name)}
                />
              </FormField>
            );
          })}

          <FormField id="interval" label="Check every">
            <Select value={String(interval)} onValueChange={(v) => setIntervalMinutes(Number(v))}>
              <SelectTrigger id="interval">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {intervals.map((m) => (
                  <SelectItem key={m} value={String(m)}>
                    {formatInterval(m)}
                    {m === platform.defaultInterval && ' (recommended)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {target ? 'Save changes' : 'Add app'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const FormField = ({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);
