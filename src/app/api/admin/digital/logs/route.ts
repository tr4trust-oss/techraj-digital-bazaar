import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { buildSchemaMissingPayload, isSchemaMissingError } from "@/lib/digitalSchema";

export async function GET() {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const [delRes, logRes, emailRes] = await Promise.all([
      admin
        .from("digital_deliveries")
        .select(
          "id, order_id, order_item_id, customer_id, product_id, variant_id, delivery_type, delivered_file_name_snapshot, delivered_url_snapshot, delivered_version, status, delivered_at, created_at",
        )
        .order("delivered_at", { ascending: false })
        .limit(200),
      admin
        .from("fulfillment_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("email_delivery_logs")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(200),
    ]);

    const missingTables: string[] = [];
    if (isSchemaMissingError(delRes.error)) missingTables.push("digital_deliveries");
    if (isSchemaMissingError(logRes.error)) missingTables.push("fulfillment_logs");
    if (isSchemaMissingError(emailRes.error)) missingTables.push("email_delivery_logs");

    if (missingTables.length > 0) {
      return NextResponse.json({
        deliveries: [],
        fulfillmentLogs: [],
        emailLogs: [],
        ...buildSchemaMissingPayload(missingTables),
      });
    }

    const deliveries = delRes.data ?? [];
    const fulfillmentLogs = logRes.data ?? [];
    const emailLogs = emailRes.data ?? [];

    const productIds = Array.from(
      new Set(deliveries.map((d: any) => d.product_id).filter(Boolean)),
    );
    const variantIds = Array.from(
      new Set(deliveries.map((d: any) => d.variant_id).filter(Boolean)),
    );
    const orderIds = Array.from(
      new Set(
        [
          ...deliveries.map((d: any) => d.order_id),
          ...fulfillmentLogs.map((l: any) => l.order_id),
          ...emailLogs.map((e: any) => e.order_id),
        ].filter(Boolean),
      ),
    );
    const customerIds = Array.from(
      new Set(
        [
          ...deliveries.map((d: any) => d.customer_id),
          ...emailLogs.map((e: any) => e.customer_id),
        ].filter(Boolean),
      ),
    );

    const [prodRes, varRes, ordRes, custRes] = await Promise.all([
      productIds.length > 0
        ? admin.from("products").select("id, name, featured_image").in("id", productIds)
        : Promise.resolve({ data: [] as any[] }),
      variantIds.length > 0
        ? admin.from("product_variants").select("id, variant_name").in("id", variantIds)
        : Promise.resolve({ data: [] as any[] }),
      orderIds.length > 0
        ? admin
            .from("orders")
            .select("id, order_number, status, payment_status, fulfillment_status")
            .in("id", orderIds)
        : Promise.resolve({ data: [] as any[] }),
      customerIds.length > 0
        ? admin.from("users").select("id, full_name, email").in("id", customerIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const productMap = new Map<string, any>((prodRes.data ?? []).map((p: any) => [p.id, p]));
    const variantMap = new Map<string, any>((varRes.data ?? []).map((v: any) => [v.id, v]));
    const orderMap = new Map<string, any>((ordRes.data ?? []).map((o: any) => [o.id, o]));
    const customerMap = new Map<string, any>((custRes.data ?? []).map((u: any) => [u.id, u]));

    const safeDeliveries = deliveries.map((d: any) => ({
      ...d,
      product: d.product_id ? productMap.get(d.product_id) ?? null : null,
      variant: d.variant_id ? variantMap.get(d.variant_id) ?? null : null,
      order: d.order_id ? orderMap.get(d.order_id) ?? null : null,
      customer: d.customer_id ? customerMap.get(d.customer_id) ?? null : null,
      hasKeyDelivered: d.delivery_type === "digital_key",
      hasFile: Boolean(d.delivered_file_name_snapshot && !d.delivered_url_snapshot),
    }));

    const hydratedFulfillment = fulfillmentLogs.map((l: any) => ({
      ...l,
      order: l.order_id ? orderMap.get(l.order_id) ?? null : null,
    }));

    const hydratedEmails = emailLogs.map((e: any) => ({
      ...e,
      order: e.order_id ? orderMap.get(e.order_id) ?? null : null,
      customer: e.customer_id ? customerMap.get(e.customer_id) ?? null : null,
    }));

    return NextResponse.json({
      schemaMissing: false,
      deliveries: safeDeliveries,
      fulfillmentLogs: hydratedFulfillment,
      emailLogs: hydratedEmails,
    });
  } catch (error: any) {
    console.error("[admin/digital/logs] GET error:", error?.message);
    return NextResponse.json(
      { error: error?.message || "Failed to load digital delivery logs" },
      { status: 500 },
    );
  }
}
