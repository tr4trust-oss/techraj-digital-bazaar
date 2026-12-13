import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import {
  dispatchOrderDeliveryEmail,
  fulfillDigitalOrder,
} from "@/lib/digitalDelivery";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin, user } = ctx;

    const { id } = await context.params;
    if (!id || !UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));

    // Optional: retry sending transactional email only without touching fulfillment lock
    if (body?.retryEmailOnly === true) {
      const emailRes = await dispatchOrderDeliveryEmail({
        admin,
        orderId: id,
        forceRetry: true,
      });
      if (!emailRes.sent) {
        return NextResponse.json(
          { error: emailRes.error || "Failed to resend email" },
          { status: 500 },
        );
      }
      return NextResponse.json({
        success: true,
        message: "Delivery email resent successfully.",
      });
    }

    // Retry failed/partial digital fulfillment idempotently
    const result = await fulfillDigitalOrder({
      admin,
      orderId: id,
      triggerSource: "admin_retry",
      actorId: user.id,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Retry fulfillment failed", result },
        { status: 409 },
      );
    }

    return NextResponse.json({
      success: true,
      result,
      message: result.alreadyFulfilled
        ? "Order is already fulfilled."
        : "Fulfillment completed successfully.",
    });
  } catch (error: any) {
    console.error("[admin/orders/retry-fulfillment] error:", error?.message);
    return NextResponse.json({ error: "Failed to retry fulfillment" }, { status: 500 });
  }
}
