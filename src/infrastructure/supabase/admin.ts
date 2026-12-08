import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

export function getSupabaseServiceRoleKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
}

export function isSupabaseAdminConfigured(): boolean {
  const { url } = getSupabaseConfig();
  return url.length > 0 && getSupabaseServiceRoleKey().length > 0;
}

/**
 * Server-only Supabase client using service_role for scheduled cron jobs
 * (e.g., Vercel Cron updating exchange_rates and trip_weather_cache).
 * NEVER import or expose this in Client Components.
 */
export function createSupabaseAdminClient(): SupabaseClient {
  const { url } = getSupabaseConfig();
  const serviceRoleKey = getSupabaseServiceRoleKey();
  if (!url || !serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY ou NEXT_PUBLIC_SUPABASE_URL não configurado no servidor."
    );
  }
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
