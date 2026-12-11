import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/env";
import {
  MOCK_SESSION_COOKIE,
  MockAuthSessionPayload,
  SerializedQuerySpec,
  decodeMockSession,
  encodeMockSession,
  executeMockRpc,
  executeSerializedMockQuery,
  getMockDb,
} from "@/lib/supabase/mockStore";

function getCookieOptions(request: Request) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" || request.url.startsWith("https://");
  return {
    path: "/",
    httpOnly: false,
    sameSite: (isHttps ? "none" : "lax") as "none" | "lax",
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 7,
  };
}

function buildSessionForUser(liveUser: any): MockAuthSessionPayload {
  return {
    user: {
      id: liveUser.id,
      email: liveUser.email,
      user_metadata: {
        full_name: liveUser.full_name || liveUser.email?.split("@")[0] || "User",
        phone: liveUser.phone || "",
        avatar_url: liveUser.avatar_url || undefined,
      },
      app_metadata: {
        role: (liveUser.role as "user" | "admin") || "user",
      },
    },
    access_token: `mock-token-${liveUser.id}`,
  };
}

export async function POST(request: Request) {
  if (isSupabaseConfigured) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const { action } = body;
    const db = getMockDb();
    const cookieOpts = getCookieOptions(request);

    if (action === "auth:getSession" || action === "auth:getUser") {
      const cookieStore = await cookies();
      const decoded = decodeMockSession(cookieStore.get(MOCK_SESSION_COOKIE)?.value);
      if (!decoded?.user?.id) {
        return NextResponse.json({ data: { user: null, session: null }, error: null });
      }
      const liveUser = db.users.find((u) => u.id === decoded.user.id);
      const session = liveUser ? buildSessionForUser(liveUser) : decoded;
      return NextResponse.json({
        data: { user: session.user, session },
        error: null,
      });
    }

    if (action === "auth:signInWithPassword") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const liveUser = db.users.find(
        (u) => String(u.email || "").toLowerCase() === email,
      );

      if (!liveUser) {
        return NextResponse.json({
          data: { user: null, session: null },
          error: { message: "Invalid login credentials" },
        });
      }

      const expected = db.passwords[email];
      if (expected && expected !== password) {
        return NextResponse.json({
          data: { user: null, session: null },
          error: { message: "Invalid login credentials" },
        });
      }

      const session = buildSessionForUser(liveUser);
      const res = NextResponse.json({
        data: { user: session.user, session },
        error: null,
      });
      res.cookies.set(MOCK_SESSION_COOKIE, encodeMockSession(session), cookieOpts);
      return res;
    }

    if (action === "auth:signUp") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const meta = body.options?.data || {};

      if (!email || !password) {
        return NextResponse.json({
          data: { user: null, session: null },
          error: { message: "Email and password are required" },
        });
      }

      const existing = db.users.find(
        (u) => String(u.email || "").toLowerCase() === email,
      );
      if (existing) {
        return NextResponse.json({
          data: { user: null, session: null },
          error: { message: "User already registered" },
        });
      }

      const now = new Date().toISOString();
      const newUser = {
        id: crypto.randomUUID(),
        email,
        username: email.split("@")[0],
        full_name: meta.full_name || email.split("@")[0] || "Customer",
        avatar_url: null,
        phone: meta.phone || "",
        wallet_balance: 0,
        role: "user" as const,
        referral_code: `TR${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        referred_by: null,
        email_verified: true,
        created_at: now,
        updated_at: now,
      };
      db.users.push(newUser);
      db.passwords[email] = password;

      const session = buildSessionForUser(newUser);
      const res = NextResponse.json({
        data: { user: session.user, session },
        error: null,
      });
      res.cookies.set(MOCK_SESSION_COOKIE, encodeMockSession(session), cookieOpts);
      return res;
    }

    if (action === "auth:signInWithOAuth") {
      const demo = db.users[0];
      const session = buildSessionForUser(demo);
      const res = NextResponse.json({
        data: { user: session.user, session },
        error: null,
      });
      res.cookies.set(MOCK_SESSION_COOKIE, encodeMockSession(session), cookieOpts);
      return res;
    }

    if (action === "auth:signOut") {
      const res = NextResponse.json({ error: null });
      res.cookies.set(MOCK_SESSION_COOKIE, "", {
        ...cookieOpts,
        maxAge: 0,
      });
      return res;
    }

    if (action === "auth:updateUser") {
      const cookieStore = await cookies();
      const decoded = decodeMockSession(cookieStore.get(MOCK_SESSION_COOKIE)?.value);
      if (!decoded?.user?.id) {
        return NextResponse.json({
          data: { user: null },
          error: { message: "Not authenticated" },
        });
      }
      const liveUser = db.users.find((u) => u.id === decoded.user.id);
      if (liveUser && body.attributes?.password) {
        db.passwords[liveUser.email] = String(body.attributes.password);
      }
      const session = liveUser ? buildSessionForUser(liveUser) : decoded;
      return NextResponse.json({
        data: { user: session.user },
        error: null,
      });
    }

    if (action === "auth:resetPasswordForEmail") {
      return NextResponse.json({ data: {}, error: null });
    }

    if (action === "db:query") {
      const spec = body.spec as SerializedQuerySpec;
      const result = await executeSerializedMockQuery(spec);
      return NextResponse.json(result);
    }

    if (action === "db:rpc") {
      const result = executeMockRpc(body.fnName, body.args || {});
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error("[mock-supabase] error:", err?.message);
    return NextResponse.json(
      { data: null, error: { message: err?.message || "Mock backend error" } },
      { status: 500 },
    );
  }
}
