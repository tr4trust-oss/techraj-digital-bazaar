import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/adminAuth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/env";

const ALLOWED_BUCKETS = new Set(["products", "payment-screenshots"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function validateMagicBytes(buffer: ArrayBuffer, claimedMime: string): boolean {
  if (buffer.byteLength < 4) return false;
  const view = new Uint8Array(buffer, 0, Math.min(12, buffer.byteLength));
  if (claimedMime === "image/jpeg" || claimedMime === "image/jpg") {
    return view[0] === 0xff && view[1] === 0xd8 && view[2] === 0xff;
  }
  if (claimedMime === "image/png") {
    return (
      view[0] === 0x89 &&
      view[1] === 0x50 &&
      view[2] === 0x4e &&
      view[3] === 0x47
    );
  }
  if (claimedMime === "image/gif") {
    return (
      view[0] === 0x47 &&
      view[1] === 0x49 &&
      view[2] === 0x46 &&
      view[3] === 0x38
    );
  }
  if (claimedMime === "image/webp") {
    return (
      view.length >= 12 &&
      view[0] === 0x52 &&
      view[1] === 0x49 &&
      view[2] === 0x46 &&
      view[3] === 0x46 &&
      view[8] === 0x57 &&
      view[9] === 0x45 &&
      view[10] === 0x42 &&
      view[11] === 0x50
    );
  }
  return false;
}

async function authenticateAdminUpload(request: Request) {
  // 1. Primary: verify cookie-backed session via supabase.auth.getUser()
  const ctx = await requireAdmin();
  if (!(ctx instanceof NextResponse)) {
    return ctx;
  }

  // Authenticated non-admin must always receive 403 Forbidden
  if (ctx.status === 403) {
    return ctx;
  }

  // 2. Fallback: verify explicit Bearer access token if cookies were missing/stale
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!bearerToken) {
    return NextResponse.json(
      {
        error:
          "Could not verify your session. Please refresh the page and try again.",
      },
      { status: 401 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await (supabase.auth as any).getUser(bearerToken);

  if (error || !user) {
    return NextResponse.json(
      {
        error:
          "Your session has expired. Please refresh the page or sign in again.",
      },
      { status: 401 },
    );
  }

  if (user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return { user, admin: createAdminClient() };
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`admin-upload:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please wait." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.resetInMs / 1000)) },
      },
    );
  }

  try {
    const authResult = await authenticateAdminUpload(request);
    if (authResult instanceof NextResponse) return authResult;
    const { admin } = authResult;

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const requestedBucket = String(formData.get("bucket") || "products");

    if (!ALLOWED_BUCKETS.has(requestedBucket)) {
      return NextResponse.json(
        { error: "Invalid storage bucket." },
        { status: 400 },
      );
    }

    if (!file) {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, and GIF images are allowed." },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image file exceeds the 5 MB size limit." },
        { status: 400 },
      );
    }

    const fileBuffer = await file.arrayBuffer();
    if (!validateMagicBytes(fileBuffer, file.type)) {
      return NextResponse.json(
        { error: "File content does not match the declared image type." },
        { status: 400 },
      );
    }

    const ext = MIME_TO_EXT[file.type] ?? "jpg";
    const folder =
      requestedBucket === "products" ? "product-images" : "qr-codes";
    const filePath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    // Use service-role admin client when configured so storage buckets remain
    // protected (not publicly writable); fall back to user client otherwise.
    const storageClient =
      !isSupabaseConfigured || isSupabaseAdminConfigured
        ? admin
        : await createClient();

    let { error: uploadError } = await storageClient.storage
      .from(requestedBucket)
      .upload(filePath, fileBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (
      uploadError &&
      String(uploadError.message || "").toLowerCase().includes("bucket") &&
      isSupabaseAdminConfigured
    ) {
      await admin.storage.createBucket(requestedBucket, {
        public: requestedBucket === "products",
      });
      const retry = await storageClient.storage
        .from(requestedBucket)
        .upload(filePath, fileBuffer, {
          contentType: file.type,
          upsert: false,
        });
      uploadError = retry.error;
    }

    if (uploadError) {
      console.error("[admin/upload] storage error:", uploadError.message);
      return NextResponse.json(
        { error: uploadError.message || "Failed to upload image to storage." },
        { status: 500 },
      );
    }

    const {
      data: { publicUrl },
    } = storageClient.storage.from(requestedBucket).getPublicUrl(filePath);

    return NextResponse.json({ url: publicUrl, path: filePath });
  } catch (error: any) {
    console.error("[admin/upload] unexpected error:", error?.message);
    return NextResponse.json(
      { error: "Failed to upload image. Please try again." },
      { status: 500 },
    );
  }
}
