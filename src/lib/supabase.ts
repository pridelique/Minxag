// Supabase connection. The URL and the public "anon" key come from .env.local
// (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). Without them the app falls back to
// local-only profiles stored in this browser.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'minxag-supabase-auth' } })
  : null;

export const cloud = supabase !== null;
