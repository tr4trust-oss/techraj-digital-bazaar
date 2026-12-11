import { createBrowserClient } from '@supabase/ssr'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
const hasRealSupabase =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes('mock.supabase.local')

type AuthListener = (event: string, session: any) => void

async function callMockEndpoint(body: Record<string, any>) {
  const res = await fetch('/api/mock-supabase', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    return {
      data: null,
      error: data?.error || { message: 'Request failed' },
    }
  }
  return data
}

function createMockBrowserClient() {
  const listeners = new Set<AuthListener>()

  const notify = (event: string, session: any) => {
    listeners.forEach((cb) => {
      try {
        cb(event, session)
      } catch {
        // Ignore subscriber callback errors
      }
    })
  }

  const createQueryBuilder = (table: string) => {
    const spec: any = {
      table,
      mode: 'select',
      selectExpr: '*',
      selectOpts: undefined,
      payload: null,
      upsertOpts: undefined,
      filters: [] as any[],
      orders: [] as any[],
      limitVal: null as number | null,
      rangeVal: null as [number, number] | null,
      expectSingle: null as 'single' | 'maybeSingle' | null,
      returnSelect: false,
    }

    const qb: any = {
      select(expr = '*', opts?: any) {
        spec.selectExpr = expr
        spec.selectOpts = opts
        if (spec.mode !== 'select') spec.returnSelect = true
        return qb
      },
      insert(rows: any) {
        spec.mode = 'insert'
        spec.payload = Array.isArray(rows) ? rows : [rows]
        return qb
      },
      update(patch: any) {
        spec.mode = 'update'
        spec.payload = patch
        return qb
      },
      upsert(rows: any, opts?: any) {
        spec.mode = 'upsert'
        spec.payload = Array.isArray(rows) ? rows : [rows]
        spec.upsertOpts = opts
        return qb
      },
      delete() {
        spec.mode = 'delete'
        return qb
      },
      eq(col: string, val: any) {
        spec.filters.push({ op: 'eq', col, val })
        return qb
      },
      neq(col: string, val: any) {
        spec.filters.push({ op: 'neq', col, val })
        return qb
      },
      in(col: string, vals: any[]) {
        spec.filters.push({ op: 'in', col, val: vals })
        return qb
      },
      ilike(col: string, val: string) {
        spec.filters.push({ op: 'ilike', col, val })
        return qb
      },
      gte(col: string, val: any) {
        spec.filters.push({ op: 'gte', col, val })
        return qb
      },
      lte(col: string, val: any) {
        spec.filters.push({ op: 'lte', col, val })
        return qb
      },
      gt(col: string, val: any) {
        spec.filters.push({ op: 'gt', col, val })
        return qb
      },
      lt(col: string, val: any) {
        spec.filters.push({ op: 'lt', col, val })
        return qb
      },
      is(col: string, val: any) {
        spec.filters.push({ op: 'is', col, val })
        return qb
      },
      or(expr: string) {
        spec.filters.push({ op: 'or', expr })
        return qb
      },
      order(col: string, opts?: { ascending?: boolean }) {
        spec.orders.push({ col, ascending: opts?.ascending ?? true })
        return qb
      },
      limit(n: number) {
        spec.limitVal = n
        return qb
      },
      range(from: number, to: number) {
        spec.rangeVal = [from, to]
        return qb
      },
      single() {
        spec.expectSingle = 'single'
        return qb
      },
      maybeSingle() {
        spec.expectSingle = 'maybeSingle'
        return qb
      },
      then(onfulfilled?: any, onrejected?: any) {
        return callMockEndpoint({ action: 'db:query', spec }).then(
          onfulfilled,
          onrejected
        )
      },
    }

    return qb
  }

  return {
    from(table: string) {
      return createQueryBuilder(table)
    },
    async rpc(fnName: string, args: Record<string, any> = {}) {
      return callMockEndpoint({ action: 'db:rpc', fnName, args })
    },
    auth: {
      onAuthStateChange(callback: AuthListener) {
        listeners.add(callback)
        callMockEndpoint({ action: 'auth:getSession' })
          .then((res) => {
            callback('INITIAL_SESSION', res?.data?.session ?? null)
          })
          .catch(() => {
            callback('INITIAL_SESSION', null)
          })
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                listeners.delete(callback)
              },
            },
          },
        }
      },
      async getSession() {
        const res = await callMockEndpoint({ action: 'auth:getSession' })
        return {
          data: { session: res?.data?.session ?? null },
          error: res?.error ?? null,
        }
      },
      async refreshSession() {
        const res = await callMockEndpoint({ action: 'auth:getSession' })
        const session = res?.data?.session ?? null
        if (session) {
          notify('TOKEN_REFRESHED', session)
        }
        return {
          data: { session, user: session?.user ?? null },
          error: res?.error ?? null,
        }
      },
      async getUser() {
        const res = await callMockEndpoint({ action: 'auth:getUser' })
        return {
          data: { user: res?.data?.user ?? null },
          error: res?.error ?? null,
        }
      },
      async signInWithPassword(creds: { email: string; password: string }) {
        const res = await callMockEndpoint({
          action: 'auth:signInWithPassword',
          email: creds.email,
          password: creds.password,
        })
        if (!res.error && res.data?.session) {
          notify('SIGNED_IN', res.data.session)
        }
        return res
      },
      async signUp(creds: { email: string; password: string; options?: any }) {
        const res = await callMockEndpoint({
          action: 'auth:signUp',
          email: creds.email,
          password: creds.password,
          options: creds.options,
        })
        if (!res.error && res.data?.session) {
          notify('SIGNED_IN', res.data.session)
        }
        return res
      },
      async signInWithOAuth(opts?: { provider?: string; options?: { redirectTo?: string } }) {
        const res = await callMockEndpoint({ action: 'auth:signInWithOAuth' })
        if (!res.error && res.data?.session) {
          notify('SIGNED_IN', res.data.session)
          if (typeof window !== 'undefined') {
            const redirectTo = opts?.options?.redirectTo
            if (redirectTo) {
              const target = new URL(redirectTo, window.location.origin)
              target.searchParams.set('code', 'mock-oauth')
              window.location.href = target.toString()
            } else {
              window.location.href = '/dashboard'
            }
          }
        }
        return { data: { provider: opts?.provider || 'google', url: null }, error: res.error ?? null }
      },
      async signOut() {
        const res = await callMockEndpoint({ action: 'auth:signOut' })
        notify('SIGNED_OUT', null)
        return res
      },
      async updateUser(attributes: any) {
        const res = await callMockEndpoint({ action: 'auth:updateUser', attributes })
        if (!res.error && res.data?.user) {
          const sessionRes = await callMockEndpoint({ action: 'auth:getSession' })
          notify('USER_UPDATED', sessionRes?.data?.session ?? null)
        }
        return res
      },
      async resetPasswordForEmail(email: string, options?: any) {
        return callMockEndpoint({
          action: 'auth:resetPasswordForEmail',
          email,
          options,
        })
      },
    },
    storage: {
      from(bucket: string) {
        return {
          getPublicUrl(path: string) {
            return {
              data: {
                publicUrl: `https://mock.supabase.local/storage/v1/object/public/${bucket}/${path}`,
              },
            }
          },
        }
      },
    },
    channel(_name: string) {
      const ch: any = {
        on: () => ch,
        subscribe: () => ch,
      }
      return ch
    },
    removeChannel(_ch: any) {},
  }
}

// Singleton pattern to ensure consistent session state across tabs
let supabaseClientSingleton: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  if (!supabaseClientSingleton) {
    if (hasRealSupabase) {
      supabaseClientSingleton = createBrowserClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY
      )
    } else {
      supabaseClientSingleton = createMockBrowserClient() as unknown as ReturnType<
        typeof createBrowserClient
      >
    }
  }
  return supabaseClientSingleton
}