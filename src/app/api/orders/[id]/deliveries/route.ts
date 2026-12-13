import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { isSchemaMissingError } from "@/lib/digitalSchema";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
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

    const { id } = await context.params;
    if (!id || !UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: order, error: orderErr } = await admin
      .from("orders")
      .select("id, order_number, user_id, status, payment_status, fulfillment_status, fulfilled_at")
      .eq("id", id)
      .maybeSingle();

    if (orderErr) throw orderErr;
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const isAdmin = user.app_metadata?.role === "admin";
    if (order.user_id !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const isPaidAndReady =
      order.payment_status === "paid" &&
      (order.status === "completed" ||
        order.fulfillment_status === "fulfilled" ||
        order.fulfillment_status === "partial");

    if (!isPaidAndReady) {
      return NextResponse.json({
        ready: false,
        order: {
          id: order.id,
          order_number: order.order_number,
          status: order.status,
          payment_status: order.payment_status,
          fulfillment_status: order.fulfillment_status,
        },
        deliveries: [],
      });
    }

    const { data: rawDeliveries, error: delErr } = await admin
      .from("digital_deliveries")
      .select("*")
      .eq("order_id", id)
      .eq("status", "delivered")
      .order("created_at", { ascending: true });

    if (delErr) {
      if (isSchemaMissingError(delErr)) {
        return NextResponse.json({
          ready: true,
          order: {
            id: order.id,
            order_number: order.order_number,
            status: order.status,
            payment_status: order.payment_status,
            fulfillment_status: order.fulfillment_status,
            fulfilled_at: order.fulfilled_at,
          },
          deliveries: [],
        });
      }
      throw delErr;
    }

    const deliveries = rawDeliveries ?? [];
    const productIds = Array.from(
      new Set(deliveries.map((d: any) => d.product_id).filter(Boolean)),
    );
    const variantIds = Array.from(
      new Set(deliveries.map((d: any) => d.variant_id).filter(Boolean)),
    );

    const [prodRes, varRes] = await Promise.all([
      productIds.length > 0
        ? admin.from("products").select("id, name, slug, featured_image").in("id", productIds)
        : Promise.resolve({ data: [] as any[] }),
      variantIds.length > 0
        ? admin.from("product_variants").select("id, variant_name").in("id", variantIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const productMap = new Map<string, any>((prodRes.data ?? []).map((p: any) => [p.id, p]));
    const variantMap = new Map<string, any>((varRes.data ?? []).map((v: any) => [v.id, v]));

    const sanitized = deliveries.map((d: any) => ({
      id: d.id,
      order_id: d.order_id,
      order_item_id: d.order_item_id,
      product_id: d.product_id,
      variant_id: d.variant_id,
      delivery_type: d.delivery_type,
      delivered_key_snapshot: d.delivery_type === "digital_key" ? d.delivered_key_snapshot : null,
      delivered_url_snapshot: d.delivered_url_snapshot ?? null,
      delivered_file_name_snapshot: d.delivered_file_name_snapshot ?? null,
      delivered_mime_type_snapshot: d.delivered_mime_type_snapshot ?? null,
      delivered_file_size_snapshot: d.delivered_file_size_snapshot ?? null,
      delivered_version: d.delivered_version ?? 1,
      instructions_snapshot: d.instructions_snapshot ?? null,
      status: d.status,
      delivered_at: d.delivered_at,
      hasFile: Boolean(d.delivered_file_path_snapshot),
      downloadUrl: d.delivered_file_path_snapshot ? `/api/downloads/${d.id}` : null,
      product: d.product_id ? productMap.get(d.product_id) ?? null : null,
      variant: d.variant_id ? variantMap.get(d.variant_id) ?? null : null,
    }));

    return NextResponse.json({
      ready: true,
      order: {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        payment_status: order.payment_status,
        fulfillment_status: order.fulfillment_status,
        fulfilled_at: order.fulfilled_at,
      },
      deliveries: sanitized,
    });
  } catch (error: any) {
    console.error("[orders/deliveries] GET error:", error?.message);
    return NextResponse.json({ error: "Failed to fetch digital deliveries" }, { status: 500 });
  }
}
