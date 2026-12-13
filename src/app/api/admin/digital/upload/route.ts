import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".zip",
  ".rar",
  ".7z",
  ".exe",
  ".msi",
  ".apk",
  ".dmg",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
]);

const BLOCKED_EXTENSIONS = new Set([
  ".html",
  ".htm",
  ".js",
  ".mjs",
  ".cjs",
  ".svg",
  ".php",
  ".sh",
  ".bat",
  ".ps1",
  ".jsp",
  ".asp",
  ".aspx",
]);

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  if (idx === -1) return "";
  return filename.slice(idx).toLowerCase();
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "Uploaded file is empty" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File exceeds the 50 MB maximum limit" },
        { status: 400 },
      );
    }

    const originalName = file.name || "digital-file";
    const ext = getExtension(originalName);

    if (BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          error:
            "Unsupported or unsafe file format. Allowed formats: PDF, ZIP, RAR, 7Z, EXE, MSI, APK, DMG, Office documents, TXT, CSV, PNG, JPG, WEBP.",
        },
        { status: 400 },
      );
    }

    const safeFileName = originalName
      .replace(/[^a-zA-Z0-9._\- ()]/g, "_")
      .replace(/\s+/g, "_");
    const storageBucket = "digital-downloads";
    const storagePath = `assets/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeFileName}`;

    const arrayBuffer = await file.arrayBuffer();
    const mimeType = file.type || "application/octet-stream";

    let { error: uploadError } = await admin.storage
      .from(storageBucket)
      .upload(storagePath, arrayBuffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (
      uploadError &&
      String(uploadError.message || "").toLowerCase().includes("bucket")
    ) {
      await admin.storage.createBucket(storageBucket, {
        public: false,
        fileSizeLimit: 104857600,
      });
      const retry = await admin.storage
        .from(storageBucket)
        .upload(storagePath, arrayBuffer, {
          contentType: mimeType,
          upsert: false,
        });
      uploadError = retry.error;
    }

    if (uploadError) {
      console.error("[admin/digital/upload] storage error:", uploadError.message);
      return NextResponse.json(
        { error: uploadError.message || "Failed to upload file to private digital storage" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      storageBucket,
      storagePath,
      fileName: originalName,
      fileSize: file.size,
      mimeType,
    });
  } catch (error: any) {
    console.error("[admin/digital/upload] error:", error?.message);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
