import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";

export async function GET() {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const [{ data: deliveries }, { data: fulfillmentLogs }, { data: emailLogs }] =
      await Promise.all([
        admin
          .from("digital_deliveries")
          .select(
            "id, order_id, order_item_id, customer_id, product_id, variant_id, delivery_type, delivered_file_name_snapshot, delivered_url_snapshot, delivered_version, status, delivered_at, created_at, product:products(id, name), variant:product_variants(id, variant_name), order:orders(id, order_number, status, payment_status), customer:users(id, full_name, email)",
          )
          .order("delivered_at", { ascending: false })
          .limit(200),
        admin
          .from("fulfillment_logs")
          .select("*, order:orders(id, order_number, status, fulfillment_status)")
          .order("created_at", { ascending: false })
          .limit(200),
        admin
          .from("email_delivery_logs")
          .select("*, order:orders(id, order_number), customer:users(id, full_name, email)")
          .order("updated_at", { ascending: false })
          .limit(200),
      ]);

    const safeDeliveries = (deliveries ?? []).map((d: any) => ({
      ...d,
      // Mask raw key values in global logs overview while indicating key delivery happened
      hasKeyDelivered: d.delivery_type === "digital_key",
      hasFile: Boolean(d.delivered_file_name_snapshot && !d.delivered_url_snapshot),
    }));

    return NextResponse.json({
      deliveries: safeDeliveries,
      fulfillmentLogs: fulfillmentLogs ?? [],
      emailLogs: emailLogs ?? [],
    });
  } catch (error: any) {
    console.error("[admin/digital/logs] GET error:", error?.message);
    return NextResponse.json({ error: "Failed to load digital delivery logs" }, { status: 500 });
  }
}
