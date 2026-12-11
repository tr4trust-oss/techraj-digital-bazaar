/**
 * Environment variable accessors with graceful fallback for environments
 * without external Supabase/Resend credentials configured.
 */

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("mock.supabase.local"),
);

export const isSupabaseAdminConfigured = Boolean(
  isSupabaseConfigured && process.env.SUPABASE_SERVICE_ROLE_KEY,
);

export const isResendConfigured = Boolean(process.env.RESEND_API_KEY);

if (typeof window === "undefined" && !isSupabaseConfigured) {
  console.warn(
    "[env] Supabase env vars not configured — running with in-memory demo store.",
  );
}

export const env = {
  supabaseUrl:
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://mock.supabase.local",
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "mock-anon-key",
  supabaseServiceRoleKey:
    process.env.SUPABASE_SERVICE_ROLE_KEY || "mock-service-role-key",
  resendApiKey: process.env.RESEND_API_KEY || "",
  adminEmail: process.env.ADMIN_EMAIL || "admin@techrajshop.com",
  contactPhone: process.env.NEXT_PUBLIC_CONTACT_PHONE ?? "+9779846908072",
} as const;
