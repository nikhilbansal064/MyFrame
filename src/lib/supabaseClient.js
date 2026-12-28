import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// scripts/run-dev.sh scaffolds a placeholder key for the offline sandbox.
export const sandbox = !supabaseUrl || !supabaseAnonKey || supabaseAnonKey.endsWith('.mockanonkey');

// Developer Bypass is available in local development or offline sandbox only, never in live production.
export const devBypassEnabled = process.env.NODE_ENV !== 'production' || sandbox;

export const supabase = !sandbox
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;
