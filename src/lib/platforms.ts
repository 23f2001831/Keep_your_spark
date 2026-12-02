// Every supported platform in one place: the tabs, forms and copy are all built from this list.
// The server keeps a matching list in supabase/functions/keepalive/index.ts.

export type PlatformId = 'supabase' | 'streamlit' | 'render' | 'railway' | 'huggingface' | 'custom';

export interface Field {
  name: 'url' | 'path' | 'secret';
  label: string;
  placeholder: string;
  hint?: string;
  required?: boolean;
}

export interface Platform {
  id: PlatformId;
  name: string;
  color: string; // dot colour used in tabs and rows
  sleepsAfter: string;
  about: string;
  method: 'http' | 'browser';
  fields: Field[];
  intervals: number[]; // minutes
  defaultInterval: number;
}

const urlField = (placeholder: string, hint?: string): Field => ({
  name: 'url',
  label: 'App URL',
  placeholder,
  hint,
  required: true,
});

const healthPath: Field = {
  name: 'path',
  label: 'Health route (optional)',
  placeholder: '/health',
  hint: 'Any light route your app serves. Avoid /robots.txt — Render answers it without waking your app.',
};

const bearerToken: Field = {
  name: 'secret',
  label: 'Bearer token (optional)',
  placeholder: 'Only if the route needs Authorization',
  hint: 'Stored encrypted. Sent as "Authorization: Bearer …".',
};

export const PLATFORMS: Platform[] = [
  {
    id: 'supabase',
    name: 'Supabase',
    color: '#3ECF8E',
    sleepsAfter: '7 days without activity',
    about: 'Free projects pause after a week of inactivity. A small query against one table keeps the database active.',
    method: 'http',
    fields: [
      urlField('https://xxxx.supabase.co', 'Project Settings → Data API → Project URL'),
      {
        name: 'secret',
        label: 'Anon or publishable key',
        placeholder: 'sb_publishable_… or eyJhbGci…',
        hint: 'Stored encrypted and never sent back to the browser.',
        required: true,
      },
      {
        name: 'path',
        label: 'Table to query',
        placeholder: 'profiles',
        hint: 'Any table. Row Level Security can hide every row — the query still counts as activity.',
        required: true,
      },
    ],
    intervals: [360, 720, 1440, 4320],
    defaultInterval: 1440,
  },
  {
    id: 'streamlit',
    name: 'Streamlit',
    color: '#FF4B4B',
    sleepsAfter: '12 hours without visitors',
    about:
      'Community Cloud ignores plain HTTP pings. A headless browser in GitHub Actions opens your app and clicks "wake up" if it is already asleep.',
    method: 'browser',
    fields: [urlField('https://your-app.streamlit.app')],
    intervals: [120, 240, 360],
    defaultInterval: 240,
  },
  {
    id: 'render',
    name: 'Render',
    color: '#6366F1',
    sleepsAfter: '15 minutes without traffic',
    about:
      'Free web services spin down after 15 idle minutes. Keeping one awake uses about 744 of your 750 free hours a month, so keep only one Render service on 10 minutes.',
    method: 'http',
    fields: [urlField('https://my-api.onrender.com'), healthPath, bearerToken],
    intervals: [10, 30, 60],
    defaultInterval: 10,
  },
  {
    id: 'railway',
    name: 'Railway',
    color: '#A855F7',
    sleepsAfter: '5–10 minutes idle',
    about:
      'Free and serverless services sleep after a few idle minutes. Staying awake spends your monthly Railway credit, so watch your usage.',
    method: 'http',
    fields: [urlField('https://my-app.up.railway.app'), healthPath, bearerToken],
    intervals: [10, 30, 60],
    defaultInterval: 10,
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    color: '#F5A524',
    sleepsAfter: '48 hours without visitors',
    about: 'Free CPU Spaces sleep after two days. A daily browser visit keeps your model demo running.',
    method: 'browser',
    fields: [urlField('https://huggingface.co/spaces/you/your-space')],
    intervals: [720, 1440],
    defaultInterval: 1440,
  },
  {
    id: 'custom',
    name: 'Other',
    color: '#64748B',
    sleepsAfter: 'depends on the host',
    about: 'Any HTTPS endpoint: Koyeb, Fly.io, your own API. Any response below 500 counts as awake.',
    method: 'http',
    fields: [urlField('https://example.com'), healthPath, bearerToken],
    intervals: [10, 30, 60, 360, 1440],
    defaultInterval: 60,
  },
];

export const platformById = (id: string) => PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[PLATFORMS.length - 1];

export function formatInterval(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${minutes / 60} h`;
  return minutes === 1440 ? '1 day' : `${minutes / 1440} days`;
}
