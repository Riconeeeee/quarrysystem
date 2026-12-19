import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
export const supabase = isSupabaseConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null

export const supabaseConfigError = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the project root .env file, then restart the dev server.'

const TABLE_KEYS = { records: 'qm_records', activity_logs: 'qm_logs' }

/**
 * Calls cb({ key, external: true }) whenever records / logs change in the database.
 * Returns an unsubscribe function (so `useEffect(() => subscribe(...))` keeps working).
 */
export function subscribe(cb) {
  if (!supabase) return () => {}
  const channel = supabase.channel('qm-live')
  Object.entries(TABLE_KEYS).forEach(([table, key]) =>
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => cb({ key, external: true })))
  channel.subscribe()
  return () => { supabase.removeChannel(channel) }
}