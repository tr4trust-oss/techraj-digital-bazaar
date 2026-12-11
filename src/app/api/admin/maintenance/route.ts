import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { isSupabaseConfigured } from "@/lib/env";
import { MOCK_MAINTENANCE_COOKIE } from "@/lib/supabase/mockStore";

// Admin sets maintenance mode → stores in DB and sets a fast-check cookie.
// Middleware reads the cookie so it never needs a DB query per request.
export async function POST(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const { active } = await request.json();

    await admin.from("site_settings").upsert({
      key: "maintenance",
      value: { active: !!active },
      updated_at: new Date().toISOString(),
    });

    const res = NextResponse.json({ success: true, active: !!active });
    if (!isSupabaseConfigured) {
      const isHttps =
        request.headers.get("x-forwarded-proto") === "https" ||
        request.url.startsWith("https://");
      res.cookies.set(MOCK_MAINTENANCE_COOKIE, active ? "true" : "", {
        path: "/",
        httpOnly: false,
        sameSite: isHttps ? "none" : "lax",
        secure: isHttps,
        maxAge: active ? 60 * 60 * 24 : 0,
      });
    }
    return res;
  } catch (error: any) {
    console.error("[admin/maintenance] error:", error.message);
    return NextResponse.json({ error: "Failed to update maintenance mode" }, { status: 500 });
  }
}
