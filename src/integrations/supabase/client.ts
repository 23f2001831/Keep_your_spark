// Browser client. Uses only the public URL + publishable/anon key; RLS protects the data.
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// Keep only https://<ref>.supabase.co, even if a longer URL (e.g. .../rest/v1/) was pasted.
const SUPABASE_URL = new URL(import.meta.env.VITE_SUPABASE_URL).origin;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});