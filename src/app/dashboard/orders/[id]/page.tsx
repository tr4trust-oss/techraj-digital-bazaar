export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import OrderDetailsClient from "./OrderDetailsClient";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select(
      `*, user:users(*), order_items(*, variant:product_variants(*, product:products(*)))`,
    )
    .eq("id", id)
    .eq("user_id", user.id) // ensure users can only view their own orders
    .single();

  if (!order) notFound();

  const isPaidAndReady =
    order.payment_status === "paid" &&
    (order.status === "completed" ||
      order.fulfillment_status === "fulfilled" ||
      order.fulfillment_status === "partial");

  let safeDeliveries: any[] = [];
  if (isPaidAndReady) {
    const { data: deliveries } = await admin
      .from("digital_deliveries")
      .select("*, product:products(id, name, slug), variant:product_variants(id, variant_name)")
      .eq("order_id", order.id)
      .eq("status", "delivered")
      .order("created_at", { ascending: true });

    safeDeliveries = (deliveries ?? []).map((d: any) => ({
      id: d.id,
      order_id: d.order_id,
      order_item_id: d.order_item_id,
      delivery_type: d.delivery_type,
      delivered_key_snapshot: d.delivery_type === "digital_key" ? d.delivered_key_snapshot : null,
      delivered_url_snapshot: d.delivered_url_snapshot ?? null,
      delivered_file_name_snapshot: d.delivered_file_name_snapshot ?? null,
      delivered_file_size_snapshot: d.delivered_file_size_snapshot ?? null,
      delivered_version: d.delivered_version ?? 1,
      instructions_snapshot: d.instructions_snapshot ?? null,
      delivered_at: d.delivered_at,
      hasFile: Boolean(d.delivered_file_path_snapshot),
      downloadUrl: d.delivered_file_path_snapshot ? `/api/downloads/${d.id}` : null,
      product: d.product ?? null,
      variant: d.variant ?? null,
    }));
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <OrderDetailsClient order={order} digitalDeliveries={safeDeliveries} />
    </div>
  );
}
