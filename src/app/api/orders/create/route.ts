import { createClient, createAdminClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { sendOrderEmail } from "@/lib/resend";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { calculatePromoDiscount } from "@/lib/promoUtils";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkDigitalInventoryAvailability,
  fulfillDigitalOrder,
} from "@/lib/digitalDelivery";

const ALLOWED_PAYMENT_METHODS = new Set(["wallet", "esewa", "khalti", "bank_transfer"]);
const MAX_ITEMS_PER_ORDER = 20;
const MAX_QTY_PER_ITEM = 99;

type AdminClient = ReturnType<typeof createAdminClient>;

interface RollbackCtx {
  admin: AdminClient;
  userId: string;
  orderId: string;
  serverFinalAmount: number;
  paymentMethod: string;
  isFullDiscount: boolean;
  usedProductCodeId?: string | null;
  promoId: string | null;
}

async function rollbackOrderSideEffects(
  ctx: RollbackCtx,
  deleteOrder = false,
): Promise<void> {
  try {
    // Release any digital_keys claimed for this order
    const { error: rbDk } = await ctx.admin
      .from("digital_keys")
      .update({
        status: "available",
        reserved_at: null,
        sold_at: null,
        order_id: null,
        order_item_id: null,
        customer_id: null,
      })
      .eq("order_id", ctx.orderId);
    if (rbDk) console.error("[rollback] digital_keys release failed:", rbDk.message);

    // Delete any digital_deliveries created for this order
    await ctx.admin.from("digital_deliveries").delete().eq("order_id", ctx.orderId);

    if (deleteOrder) {
      await ctx.admin.from("order_items").delete().eq("order_id", ctx.orderId);
      const { error } = await ctx.admin.from("orders").delete().eq("id", ctx.orderId);
      if (error) console.error("[rollback] order delete failed — orderId:", ctx.orderId, error.message);
    }

    if (ctx.paymentMethod === "wallet" && !ctx.isFullDiscount) {
      const { error: rbW } = await ctx.admin.rpc("increment_wallet", {
        p_user_id: ctx.userId,
        p_amount: ctx.serverFinalAmount,
      });
      if (rbW) console.error("[rollback] increment_wallet failed — orderId:", ctx.orderId, rbW.message);
      const { error: rbT } = await ctx.admin
        .from("wallet_transactions")
        .delete()
        .eq("reference_id", ctx.orderId)
        .eq("transaction_type", "purchase");
      if (rbT) console.error("[rollback] wallet_transactions delete failed — orderId:", ctx.orderId, rbT.message);
    }

    if (ctx.usedProductCodeId) {
      const { error } = await ctx.admin
        .from("product_codes")
        .update({ is_used: false, order_id: null, used_at: null })
        .eq("id", ctx.usedProductCodeId);
      if (error) console.error("[rollback] gift card unmark failed:", error.message);
    }

    const { error: rbC } = await ctx.admin
      .from("product_codes")
      .update({ is_used: false, order_id: null, used_at: null })
      .eq("order_id", ctx.orderId);
    if (rbC) console.error("[rollback] product_codes unmark failed:", rbC.message);

    if (ctx.promoId) {
      const { error } = await ctx.admin.rpc("decrement_promo_usage", { promo_id: ctx.promoId });
      if (error) console.error("[rollback] decrement_promo_usage failed:", error.message);
    }
  } catch (err: any) {
    console.error("[rollback] unexpected throw in rollbackOrderSideEffects — orderId:", ctx.orderId, err?.message);
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`order:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before placing another order." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }

  const admin = createAdminClient();
  let promoId: string | null = null;

  try {
    const supabase = await createClient();

    // 1. AUTHENTICATE USER
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. PARSE REQUEST — amounts are computed strictly server-side
    const orderData = await request.json();
    const {
      items,
      paymentMethod,
      deliveryDetails,
      paymentScreenshotUrl,
      paymentMeta,
      promoCode,
    } = orderData;

    if (paymentScreenshotUrl != null && paymentScreenshotUrl !== "") {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
      const allowed =
        typeof paymentScreenshotUrl === "string" &&
        (isSupabaseConfigured
          ? paymentScreenshotUrl.startsWith(`${supabaseUrl}/storage/`)
          : paymentScreenshotUrl.startsWith("data:image/") ||
            paymentScreenshotUrl.startsWith("https://mock.supabase.local/storage/"));
      if (!allowed) {
        return NextResponse.json({ error: "Invalid screenshot URL" }, { status: 400 });
      }
    }

    const ALLOWED_DELIVERY_KEYS = new Set(["contactEmail", "contactPhone", "notes"]);
    const safeDeliveryDetails: Record<string, string> = {};
    if (deliveryDetails != null) {
      if (typeof deliveryDetails !== "object" || Array.isArray(deliveryDetails)) {
        return NextResponse.json({ error: "Invalid delivery details" }, { status: 400 });
      }
      if (JSON.stringify(deliveryDetails).length > 2048) {
        return NextResponse.json({ error: "Delivery details too large" }, { status: 400 });
      }
      for (const [k, v] of Object.entries(deliveryDetails)) {
        if (ALLOWED_DELIVERY_KEYS.has(k) && typeof v === "string") {
          safeDeliveryDetails[k] = v.slice(0, 500);
        }
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Order must contain items" }, { status: 400 });
    }
    if (items.length > MAX_ITEMS_PER_ORDER) {
      return NextResponse.json({ error: `Order cannot exceed ${MAX_ITEMS_PER_ORDER} items` }, { status: 400 });
    }

    if (!paymentMethod || !ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QTY_PER_ITEM) {
        return NextResponse.json(
          { error: `Quantity must be between 1 and ${MAX_QTY_PER_ITEM} per item` },
          { status: 400 },
        );
      }
    }

    const sanitizedPromoCode = typeof promoCode === "string"
      ? promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 50) || null
      : null;

    // 3. FETCH AUTHORITATIVE PRICES & PRODUCT CONFIG FROM DB
    const variantIds: string[] = [...new Set(items.map((i: any) => i.variantId).filter(Boolean))];
    const combinationIds: string[] = [...new Set(items.map((i: any) => i.combinationId).filter(Boolean))];

    const [variantResult, combinationResult] = await Promise.all([
      variantIds.length > 0
        ? admin
            .from("product_variants")
            .select("id, price, is_active, product_id, variant_name, stock_type, stock_quantity, product:products(id, name, requires_manual_delivery)")
            .in("id", variantIds)
        : Promise.resolve({ data: [] as any[], error: null }),
      combinationIds.length > 0
        ? admin
            .from("option_combinations")
            .select("id, calculated_price, is_active, product_id")
            .in("id", combinationIds)
        : Promise.resolve({ data: [] as any[], error: null }),
    ]);

    if (variantResult.error) {
      return NextResponse.json({ error: "Failed to verify product prices" }, { status: 500 });
    }

    const variantPriceMap = new Map((variantResult.data ?? []).map((v: any) => [v.id, v]));
    const combinationPriceMap = new Map((combinationResult.data ?? []).map((c: any) => [c.id, c]));

    type ResolvedItem = {
      variantId: string;
      productId: string;
      combinationId: string | null;
      quantity: number;
      unitPrice: number;
      productName: string;
      variantName: string;
      stockType: string | null;
      stockQuantity: number | null;
      requiresManual: boolean;
      optionSelections: Record<string, string | string[]> | null;
    };

    const MAX_OPTION_SELECTIONS_BYTES = 2048;
    const resolvedItems: ResolvedItem[] = [];

    for (const item of items) {
      if (!item.variantId || !Number.isInteger(item.quantity) || item.quantity < 1) {
        return NextResponse.json(
          { error: "Invalid item: missing variantId or quantity" },
          { status: 400 },
        );
      }

      const variant = variantPriceMap.get(item.variantId) as any;
      if (!variant || !variant.is_active) {
        return NextResponse.json(
          { error: "One or more products are unavailable" },
          { status: 400 },
        );
      }

      let combination = null;
      if (item.combinationId) {
        combination = combinationPriceMap.get(item.combinationId) as any;
        if (!combination || combination.product_id !== variant.product_id) {
          return NextResponse.json({ error: "Invalid product configuration" }, { status: 400 });
        }
        if (!combination.is_active) {
          return NextResponse.json({ error: "One or more products are unavailable" }, { status: 400 });
        }
      }

      let safeOptionSelections: Record<string, string | string[]> | null = null;
      if (item.optionSelections != null) {
        if (typeof item.optionSelections !== "object" || Array.isArray(item.optionSelections)) {
          return NextResponse.json({ error: "Invalid option selections" }, { status: 400 });
        }
        if (JSON.stringify(item.optionSelections).length > MAX_OPTION_SELECTIONS_BYTES) {
          return NextResponse.json({ error: "Option selections too large" }, { status: 400 });
        }
        safeOptionSelections = item.optionSelections as Record<string, string | string[]>;
      }

      const unitPrice = combination?.calculated_price ?? variant.price;
      resolvedItems.push({
        variantId: item.variantId,
        productId: variant.product_id,
        combinationId: item.combinationId || null,
        quantity: item.quantity,
        unitPrice,
        productName: variant.product?.name || "Product",
        variantName: variant.variant_name || "Standard",
        stockType: variant.stock_type ?? null,
        stockQuantity: variant.stock_quantity ?? null,
        requiresManual: Boolean(variant.product?.requires_manual_delivery),
        optionSelections: safeOptionSelections,
      });
    }

    // 3b. SERVER-SIDE DIGITAL INVENTORY PRE-CHECK (prevents overselling)
    const stockCheck = await checkDigitalInventoryAvailability(
      admin,
      resolvedItems.map((ri) => ({
        variantId: ri.variantId,
        productId: ri.productId,
        productName: ri.productName,
        variantName: ri.variantName,
        quantity: ri.quantity,
        stockType: ri.stockType,
        stockQuantity: ri.stockQuantity,
      })),
    );

    if (!stockCheck.ok) {
      return NextResponse.json(
        { error: stockCheck.error || "Requested quantity is unavailable" },
        { status: 409 },
      );
    }

    const serverTotalAmount = resolvedItems.reduce(
      (sum, i) => sum + i.unitPrice * i.quantity,
      0,
    );

    // 4. PROMO CODE VALIDATION
    let serverDiscountAmount = 0;

    if (sanitizedPromoCode) {
      const { data: promo, error: promoError } = await admin
        .from("promo_codes")
        .select(
          "id, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, usage_count, expires_at, is_active",
        )
        .eq("code", sanitizedPromoCode)
        .eq("is_active", true)
        .maybeSingle();

      if (promoError || !promo) {
        return NextResponse.json({ error: "Invalid or expired promo code" }, { status: 400 });
      }
      if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
        return NextResponse.json({ error: "Promo code has expired" }, { status: 400 });
      }
      if (serverTotalAmount < (promo.min_order_amount || 0)) {
        return NextResponse.json(
          { error: `Minimum order of Rs. ${promo.min_order_amount} required` },
          { status: 400 },
        );
      }
      if (promo.usage_limit && promo.usage_count >= promo.usage_limit) {
        return NextResponse.json({ error: "Promo code usage limit reached" }, { status: 400 });
      }

      serverDiscountAmount = calculatePromoDiscount(serverTotalAmount, promo);
      promoId = promo.id;

      const { error: incrementError } = await admin.rpc("increment_promo_usage", {
        promo_id: promoId,
      });
      if (incrementError) {
        return NextResponse.json({ error: "Failed to apply promo code" }, { status: 400 });
      }
    }

    const serverFinalAmount = Math.max(0, serverTotalAmount - serverDiscountAmount);
    const isFullDiscount = serverFinalAmount === 0;
    const isInstantPayment = isFullDiscount || paymentMethod === "wallet";

    const orderNumber = `TR-${crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
    const orderId = crypto.randomUUID();

    const usedCodeStr =
      typeof paymentMeta?.usedCode === "string"
        ? paymentMeta.usedCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 50) || null
        : null;

    let usedProductCodeId: string | null = null;

    const rbCtx: RollbackCtx = {
      admin,
      userId: user.id,
      orderId,
      serverFinalAmount,
      paymentMethod,
      isFullDiscount,
      usedProductCodeId: null,
      promoId,
    };

    // 5. HANDLE GIFT CARD PAYMENT REDEMPTION
    if (usedCodeStr) {
      const { data: markedRows, error: markUsedError } = await admin
        .from("product_codes")
        .update({
          is_used: true,
          order_id: orderId,
          used_at: new Date().toISOString(),
        })
        .eq("code", usedCodeStr)
        .eq("is_used", false)
        .select("id");

      if (markUsedError || !markedRows || markedRows.length === 0) {
        if (promoId) {
          await admin.rpc("decrement_promo_usage", { promo_id: promoId });
        }
        return NextResponse.json({ error: "Gift card has already been used" }, { status: 400 });
      }

      usedProductCodeId = markedRows[0].id;
      rbCtx.usedProductCodeId = usedProductCodeId;
    }

    // 6. WALLET DEDUCTION (atomic RPC)
    if (paymentMethod === "wallet" && !isFullDiscount) {
      const { data: balanceAfterDeduction, error: deductionError } = await admin.rpc(
        "deduct_wallet_balance",
        {
          user_id: user.id,
          amount: serverFinalAmount,
        },
      );

      if (deductionError) {
        if (usedProductCodeId) {
          await admin
            .from("product_codes")
            .update({ is_used: false, order_id: null, used_at: null })
            .eq("id", usedProductCodeId);
        }
        if (promoId) {
          await admin.rpc("decrement_promo_usage", { promo_id: promoId });
        }
        return NextResponse.json(
          { error: "Insufficient balance or payment failed" },
          { status: 400 },
        );
      }

      const { error: txnInsertError } = await admin.from("wallet_transactions").insert({
        user_id: user.id,
        amount: serverFinalAmount,
        type: "debit",
        transaction_type: "purchase",
        reference_id: orderId,
        description: `Order #${orderNumber}`,
        status: "completed",
        balance_after: balanceAfterDeduction ?? 0,
      });

      if (txnInsertError) {
        console.error("[wallet_transactions] debit insert failed:", txnInsertError.message);
        await rollbackOrderSideEffects(rbCtx);
        return NextResponse.json({ error: "Failed to record payment transaction" }, { status: 500 });
      }
    }

    // 7. CREATE ORDER & ORDER ITEMS (pending fulfillment until engine runs for instant payments)
    const initialOrderStatus = isInstantPayment ? "processing" : "pending";
    const initialPaymentStatus = isInstantPayment ? "paid" : "pending";
    const initialDeliveryType = isInstantPayment ? "auto" : "manual";

    const { data: createdOrder, error: orderError } = await admin
      .from("orders")
      .insert([
        {
          id: orderId,
          order_number: orderNumber,
          user_id: user.id,
          total_amount: serverTotalAmount,
          discount_amount: serverDiscountAmount,
          final_amount: serverFinalAmount,
          promo_code: sanitizedPromoCode,
          status: initialOrderStatus,
          fulfillment_status: "pending",
          payment_method: paymentMethod,
          payment_status: initialPaymentStatus,
          payment_screenshot_url: paymentScreenshotUrl ?? null,
          delivery_type: initialDeliveryType,
          delivery_details: {
            ...safeDeliveryDetails,
            transaction_id: paymentMeta?.transactionId,
            amount_paid: paymentMeta?.amountPaid,
          },
        },
      ])
      .select("order_number")
      .single();

    if (orderError) {
      console.error("[order] insert failed:", orderError.message);
      await rollbackOrderSideEffects(rbCtx);
      return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
    }

    const orderItemsPayload = resolvedItems.map((item) => ({
      order_id: orderId,
      variant_id: item.variantId,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.unitPrice * item.quantity,
      status: "pending",
      delivered_code: null,
      combination_id: item.combinationId,
      option_selections: item.optionSelections,
    }));

    const { error: itemsError } = await admin
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsError) {
      console.error("[order_items] insert failed:", itemsError.message);
      await rollbackOrderSideEffects(rbCtx, true);
      return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
    }

    const finalOrderNumber = createdOrder?.order_number || orderNumber;

    // 8. INSTANT FULFILLMENT (WALLET OR 100% PROMO ONLY)
    // Manual payments (esewa, khalti, bank_transfer) NEVER deliver keys or downloads until Admin approves!
    if (isInstantPayment) {
      const fulfillResult = await fulfillDigitalOrder({
        admin,
        orderId,
        triggerSource: "wallet_checkout",
        actorId: user.id,
      });

      if (!fulfillResult.success) {
        // Atomic safety: concurrent buyer claimed the last key — rollback wallet + order cleanly
        await rollbackOrderSideEffects(rbCtx, true);
        return NextResponse.json(
          {
            error:
              fulfillResult.error ||
              "Product went out of stock during checkout. Your wallet was not charged.",
          },
          { status: 409 },
        );
      }

      const finalStatus = fulfillResult.hasManualItems ? "processing" : "completed";
      return NextResponse.json({
        success: true,
        orderId,
        orderNumber: finalOrderNumber,
        finalAmount: serverFinalAmount,
        discountAmount: serverDiscountAmount,
        paymentStatus: "paid",
        orderStatus: finalStatus,
        deliveredKeysCount: fulfillResult.deliveredKeysCount,
        deliveredDownloadsCount: fulfillResult.deliveredDownloadsCount,
      });
    }

    // 9. MANUAL PAYMENT ORDER CONFIRMATION EMAIL (NO KEYS/DOWNLOADS SENT YET)
    if (user.email) {
      await sendOrderEmail(
        user.email,
        finalOrderNumber,
        serverFinalAmount,
        resolvedItems.map((i) => ({
          productName: i.productName,
          variantName: i.variantName,
          quantity: i.quantity,
          delivered_code: null,
          optionSelections: i.optionSelections,
        })),
      );
    }

    return NextResponse.json({
      success: true,
      orderId,
      orderNumber: finalOrderNumber,
      finalAmount: serverFinalAmount,
      discountAmount: serverDiscountAmount,
      paymentStatus: "pending",
      orderStatus: "pending",
    });
  } catch (error: any) {
    console.error("Order creation error:", error);
    if (promoId) {
      const { error: rbPromo } = await admin.rpc("decrement_promo_usage", { promo_id: promoId });
      if (rbPromo) console.error("[rollback] outer-catch decrement_promo_usage failed:", rbPromo.message);
    }
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
