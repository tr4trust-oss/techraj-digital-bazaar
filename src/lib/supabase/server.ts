import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { env, isSupabaseConfigured, isSupabaseAdminConfigured } from '@/lib/env'
import {
  MOCK_SESSION_COOKIE,
  createMockServerSupabase,
  decodeMockSession,
} from '@/lib/supabase/mockStore'

// cache() deduplicates calls within a single request — cookies() is only read once
// even when multiple Server Components or API handlers call createClient().
export const createClient = cache(async () => {
  if (!isSupabaseConfigured) {
    const cookieStore = await cookies()
    const rawSession = cookieStore.get(MOCK_SESSION_COOKIE)?.value
    const session = decodeMockSession(rawSession)
    return createMockServerSupabase(session) as unknown as ReturnType<
      typeof createServerClient<any>
    >
  }

  const cookieStore = await cookies()

  return createServerClient(
    env.supabaseUrl,
    env.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from a Server Component — safe to ignore because middleware
            // handles session refresh and sets the updated cookies on the response.
          }
        },
      },
    }
  )
})

// Uses ESM import (not require) so it works on Edge Runtime and strict ESM builds.
// The service role key bypasses RLS — only use server-side, never expose to the client.
export function createAdminClient() {
  if (!isSupabaseConfigured || !isSupabaseAdminConfigured) {
    return createMockServerSupabase(null) as unknown as ReturnType<
      typeof createSupabaseClient<any>
    >
  }

  return createSupabaseClient(
    env.supabaseUrl,
    env.supabaseServiceRoleKey
  )
}
