import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** Null when the build has no Supabase settings: the app then runs in guest mode only. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
