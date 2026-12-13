import { NextResponse } from "next/server";
import { sendOrderStatusEmail } from "@/lib/resend";
import { requireAdmin } from "@/lib/adminAuth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { fulfillDigitalOrder } from "@/lib/digitalDelivery";

export async function GET(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10), 200);
    const status = searchParams.get("status");
    const payment = searchParams.get("payment");
    const search = searchParams.get("search");
    const offset = (page - 1) * limit;

    let query = admin
      .from("orders")
      .select(
        `
        *,
        user:users(full_name, email, phone),
        order_items(
          id, quantity, status, delivered_code,
          variant:product_variants(variant_name, product:products(name))
        ),
        digital_deliveries(id, delivery_type, status)
      `,
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status && status !== "all") query = query.eq("status", status);
    if (payment && payment !== "all") query = query.eq("payment_method", payment);

    if (search) {
      const safeSearch = String(search).slice(0, 100);
      query = query.or(`order_number.ilike.%${safeSearch}%`);
    }

    const { data: orders, error, count } = await query;
    if (error) throw error;

    return NextResponse.json({
      orders: orders ?? [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit),
    });
  } catch (error: any) {
    console.error("[admin/orders] GET error:", error.message);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

const ALLOWED_ORDER_UPDATES = new Set<string>([
  "status",
  "payment_status",
  "admin_notes",
  "delivery_details",
]);

export async function PATCH(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`admin-order-update:${ip}`, 60, 60000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }

  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin, user } = ctx;

    const { orderId, updates: rawUpdates } = await request.json();
    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    for (const key of Object.keys(rawUpdates ?? {})) {
      if (ALLOWED_ORDER_UPDATES.has(key)) updates[key] = rawUpdates[key];
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    const { data: existingOrder, error: fetchErr } = await admin
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // When marking an order completed, use the atomic idempotent fulfillment engine!
    if (updates.status === "completed") {
      // Save optional admin_notes/delivery_details and mark paid first
      const prePatch: Record<string, unknown> = {
        payment_status: "paid",
        updated_at: new Date().toISOString(),
      };
      if (updates.admin_notes !== undefined) prePatch.admin_notes = updates.admin_notes;
      if (updates.delivery_details !== undefined) prePatch.delivery_details = updates.delivery_details;

      await admin.from("orders").update(prePatch).eq("id", orderId);

      const fulfillResult = await fulfillDigitalOrder({
        admin,
        orderId,
        triggerSource: "manual_approval",
        actorId: user.id,
      });

      const { data: refreshedOrder } = await admin
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .maybeSingle();

      if (!fulfillResult.success) {
        return NextResponse.json(
          {
            error: fulfillResult.error || "Fulfillment failed — check digital inventory",
            fulfillmentFailed: true,
            order: refreshedOrder,
          },
          { status: 409 },
        );
      }

      if (fulfillResult.alreadyFulfilled) {
        return NextResponse.json({
          success: true,
          alreadyFulfilled: true,
          order: refreshedOrder,
          message: "Order was already fulfilled. No duplicate keys or emails were sent.",
        });
      }

      return NextResponse.json({
        success: true,
        order: refreshedOrder,
        deliveredKeysCount: fulfillResult.deliveredKeysCount,
        deliveredDownloadsCount: fulfillResult.deliveredDownloadsCount,
        message: "Order completed and digital items delivered",
      });
    }

    // Standard non-completion status/field updates
    const { data: order, error: updateError } = await admin
      .from("orders")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .select()
      .maybeSingle();

    if (updateError) throw updateError;
    if (!order) {
      return NextResponse.json({ error: "Order not found or no changes made" }, { status: 404 });
    }

    if (updates.status && ["processing", "cancelled"].includes(updates.status as string)) {
      try {
        const { data: customer } = await admin
          .from("users")
          .select("email")
          .eq("id", order.user_id)
          .single();
        if ((customer as any)?.email) {
          await sendOrderStatusEmail(
            (customer as any).email,
            order.order_number || order.id,
            updates.status as string,
            order.final_amount,
          );
        }
      } catch (emailError) {
        console.error("Failed to send status email:", emailError);
      }
    }

    return NextResponse.json({ success: true, order, message: "Order updated successfully" });
  } catch (error: any) {
    console.error("[admin/orders] PATCH error:", error.message);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const { confirmToken } = await request.json().catch(() => ({}));
    if (confirmToken !== "CONFIRM_DELETE_ALL_ORDERS") {
      return NextResponse.json(
        { error: "Missing confirmation token. Send { confirmToken: 'CONFIRM_DELETE_ALL_ORDERS' }." },
        { status: 400 },
      );
    }

    const { error: itemsError } = await admin
      .from("order_items")
      .delete()
      .gte("created_at", "2000-01-01");

    if (itemsError) throw itemsError;

    const { error: ordersError } = await admin
      .from("orders")
      .delete()
      .gte("created_at", "2000-01-01");

    if (ordersError) throw ordersError;

    return NextResponse.json({ success: true, message: "All orders cleared" });
  } catch (error: any) {
    console.error("[admin/orders] DELETE error:", error.message);
    return NextResponse.json({ error: "Failed to clear orders" }, { status: 500 });
  }
}
