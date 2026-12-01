interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd.supabase.co. Unset = guest-only app. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase publishable (or legacy anon) key. Public by design; row-level security protects the data. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
