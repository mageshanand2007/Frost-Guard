import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase browser client. Configured only through Vite env variables:
 *   VITE_SUPABASE_URL                 project URL
 *   VITE_SUPABASE_PUBLISHABLE_KEY     publishable (anon-role) key
 * The publishable key is safe for the browser; access is governed by RLS.
 * Never put a secret/service-role key in VITE_* variables.
 * When unset, the app falls back to bundled seed data.
 */
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const SUPABASE_CONFIGURED = Boolean(url && publishableKey);

export const supabase: SupabaseClient | null = SUPABASE_CONFIGURED
  ? createClient(url as string, publishableKey as string, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;
