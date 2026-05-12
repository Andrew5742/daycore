import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const CONFIG_KEY = 'daycore.supabase.config';

export type SupabaseConfig = {
  url: string;
  anonKey: string;
};

export function getSavedConfig(): SupabaseConfig | null {
  const raw = localStorage.getItem(CONFIG_KEY);

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as SupabaseConfig;
      if (parsed.url && parsed.anonKey) {
        return {
          url: parsed.url.trim(),
          anonKey: parsed.anonKey.trim()
        };
      }
    } catch {
      return null;
    }
  }

  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (envUrl && envKey) {
    return {
      url: envUrl.trim(),
      anonKey: envKey.trim()
    };
  }

  return null;
}

export function saveConfig(config: SupabaseConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function clearConfig() {
  localStorage.removeItem(CONFIG_KEY);
}

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (client) return client;

  const config = getSavedConfig();
  if (!config) return null;

  client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  return client;
}

export function resetSupabaseClient() {
  client = null;
}