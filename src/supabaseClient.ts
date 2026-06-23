// supabaseClient.ts
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined

// Keep this flag if you want to show a friendly error somewhere
export const SUPABASE_ENV_OK =
  typeof SUPABASE_URL === 'string' &&
  SUPABASE_URL.length > 0 &&
  typeof SUPABASE_ANON_KEY === 'string' &&
  SUPABASE_ANON_KEY.length > 0

if (!SUPABASE_ENV_OK) {
  // Fail fast - app can't talk to Supabase without these
  // This will surface clearly in the console / logs.
  throw new Error(
    'Supabase environment variables are missing. ' +
      'Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
  )
}

export const supabase = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
  global: {
    fetch: async (input, init) => {
      try {
        return await fetch(input, init)
      } catch (e) {
        console.warn('[supabase fetch retrying]', e)
        await new Promise((r) => setTimeout(r, 250))
        return await fetch(input, init)
      }
    },
  },
})
