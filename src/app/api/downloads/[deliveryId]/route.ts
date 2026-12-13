import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeDownloadFilename(name: string): string {
  const cleaned = name
    .replace(/[\r\n"]/g, "")
    .replace(/[^a-zA-Z0-9._\- ()]/g, "_")
    .trim();
  return cleaned || "digital-download";
}

function sanitizeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ deliveryId: string }> },
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { deliveryId } = await context.params;
    if (!deliveryId || !UUID_RE.test(deliveryId)) {
      return NextResponse.json({ error: "Invalid delivery ID" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: delivery, error: fetchErr } = await admin
      .from("digital_deliveries")
      .select("*, order:orders(id, user_id, status, payment_status, fulfillment_status)")
      .eq("id", deliveryId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!delivery) {
      return NextResponse.json({ error: "Digital delivery not found" }, { status: 404 });
    }

    const isAdmin = user.app_metadata?.role === "admin";
    const ownerId = delivery.customer_id || delivery.order?.user_id;
    if (ownerId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const order = delivery.order;
    const isPaidAndReady =
      order &&
      order.payment_status === "paid" &&
      (order.status === "completed" ||
        order.fulfillment_status === "fulfilled" ||
        order.fulfillment_status === "partial");

    if (!isPaidAndReady || delivery.status !== "delivered") {
      return NextResponse.json(
        { error: "Download is locked until order payment is verified and completed." },
        { status: 403 },
      );
    }

    if (delivery.delivery_type !== "digital_download") {
      return NextResponse.json({ error: "This delivery item is not a file download." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode");

    if (delivery.delivered_file_path_snapshot) {
      if (mode === "signed" && isSupabaseConfigured) {
        const { data: signedData, error: signedErr } = await admin.storage
          .from("digital-downloads")
          .createSignedUrl(delivery.delivered_file_path_snapshot, 120);

        if (signedErr || !signedData?.signedUrl) {
          return NextResponse.json({ error: "Unable to generate download link" }, { status: 500 });
        }
        return NextResponse.json({ signedUrl: signedData.signedUrl, expiresIn: 120 });
      }

      const { data: fileBlob, error: dlErr } = await admin.storage
        .from("digital-downloads")
        .download(delivery.delivered_file_path_snapshot);

      if (dlErr || !fileBlob) {
        return NextResponse.json({ error: "File not available in storage" }, { status: 404 });
      }

      const arrayBuffer = await fileBlob.arrayBuffer();
      const safeFilename = sanitizeDownloadFilename(
        delivery.delivered_file_name_snapshot || "digital-product",
      );
      const mimeType =
        delivery.delivered_mime_type_snapshot || fileBlob.type || "application/octet-stream";

      return new NextResponse(arrayBuffer, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Disposition": `attachment; filename="${safeFilename}"`,
          "Content-Length": String(arrayBuffer.byteLength),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const safeExternalUrl = sanitizeHttpUrl(delivery.delivered_url_snapshot);
    if (safeExternalUrl) {
      if (mode === "json") {
        return NextResponse.json({ externalUrl: safeExternalUrl });
      }
      return NextResponse.redirect(safeExternalUrl);
    }

    return NextResponse.json({ error: "No downloadable asset attached to this delivery" }, { status: 404 });
  } catch (error: any) {
    console.error("[api/downloads] GET error:", error?.message);
    return NextResponse.json({ error: "Failed to download digital file" }, { status: 500 });
  }
}
