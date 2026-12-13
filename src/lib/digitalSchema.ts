export function isSchemaMissingError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || err.details || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "PGRST200" ||
    code === "42P01" ||
    msg.includes("schema cache") ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

export function getSupabaseHostHint(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  if (!raw || raw.includes("mock.supabase.local")) {
    return "local demo store (no Supabase URL configured)";
  }
  try {
    return new URL(raw).hostname;
  } catch {
    return raw;
  }
}

export function buildSchemaMissingPayload(missingTables: string[]) {
  const host = getSupabaseHostHint();
  const uniqueTables = Array.from(new Set(missingTables.filter(Boolean)));
  return {
    schemaMissing: true,
    missingTables: uniqueTables,
    supabaseHost: host,
    schemaMessage: `Supabase schema needs setup or reload on (${host}) — missing or uncached: ${uniqueTables.join(", ")}. Run database/migrations/011_digital_delivery_system.sql in Supabase SQL Editor and reload schema cache.`,
  };
}
