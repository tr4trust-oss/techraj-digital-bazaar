import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: deliveries, error } = await admin
      .from("digital_deliveries")
      .select(
        `
        *,
        order:orders(id, order_number, status, payment_status, fulfillment_status, created_at),
        product:products(id, name, slug, featured_image),
        variant:product_variants(id, variant_name)
      `,
      )
      .eq("customer_id", user.id)
      .eq("status", "delivered")
      .order("delivered_at", { ascending: false });

    if (error) throw error;

    const validDeliveries = (deliveries ?? [])
      .filter((d: any) => {
        const o = d.order;
        return (
          o &&
          o.payment_status === "paid" &&
          (o.status === "completed" ||
            o.fulfillment_status === "fulfilled" ||
            o.fulfillment_status === "partial")
        );
      })
      .map((d: any) => ({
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
        delivered_at: d.delivered_at,
        hasFile: Boolean(d.delivered_file_path_snapshot),
        downloadUrl: d.delivered_file_path_snapshot ? `/api/downloads/${d.id}` : null,
        order: d.order
          ? {
              id: d.order.id,
              order_number: d.order.order_number,
              created_at: d.order.created_at,
            }
          : null,
        product: d.product ?? null,
        variant: d.variant ?? null,
      }));

    return NextResponse.json({
      keys: validDeliveries.filter((d: any) => d.delivery_type === "digital_key"),
      downloads: validDeliveries.filter((d: any) => d.delivery_type === "digital_download"),
    });
  } catch (error: any) {
    console.error("[dashboard/digital-assets] GET error:", error?.message);
    return NextResponse.json({ error: "Failed to load digital library" }, { status: 500 });
  }
}
