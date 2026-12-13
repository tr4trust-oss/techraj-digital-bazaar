import { createAdminClient } from "@/lib/supabase/server";
import {
  sendDigitalDownloadDeliveryEmail,
  sendDigitalKeyDeliveryEmail,
  sendOrderStatusEmail,
  type DigitalDownloadEmailItem,
  type DigitalKeyEmailItem,
} from "@/lib/resend";

type AdminClient = ReturnType<typeof createAdminClient>;

export type TriggerSource = "wallet_checkout" | "manual_approval" | "admin_retry";

export interface InventoryCheckItem {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  quantity: number;
  stockType: string | null;
  stockQuantity: number | null;
}

export interface InventoryCheckResult {
  ok: boolean;
  error?: string;
}

function getPublicBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://www.techrajshop.com")
  ).replace(/\/$/, "");
}

/**
 * Validates key / limited stock availability server-side BEFORE charging wallet or creating order.
 */
export async function checkDigitalInventoryAvailability(
  admin: AdminClient,
  items: InventoryCheckItem[],
): Promise<InventoryCheckResult> {
  if (items.length === 0) return { ok: true };

  // Group quantities by variantId AND by productId
  const qtyByVariant = new Map<string, { item: InventoryCheckItem; totalQty: number }>();
  const productIds = new Set<string>();

  for (const item of items) {
    productIds.add(item.productId);
    const existing = qtyByVariant.get(item.variantId);
    if (existing) {
      existing.totalQty += item.quantity;
    } else {
      qtyByVariant.set(item.variantId, { item, totalQty: item.quantity });
    }
  }

  const { data: digitalConfigs } = await admin
    .from("digital_products")
    .select("*")
    .in("product_id", Array.from(productIds));

  const digitalMap = new Map<string, any>(
    (digitalConfigs ?? []).map((dp: any) => [dp.product_id, dp]),
  );

  for (const [variantId, { item, totalQty }] of qtyByVariant.entries()) {
    const dp = digitalMap.get(item.productId);

    // 1. Digital Key Inventory products
    if (dp && (dp.delivery_mode === "key_inventory" || dp.delivery_mode === "hybrid")) {
      const { data: availableKeys, error } = await admin
        .from("digital_keys")
        .select("id, variant_id")
        .eq("product_id", item.productId)
        .eq("status", "available");

      if (error) {
        return { ok: false, error: "Unable to verify digital key inventory." };
      }

      const matchingCount = (availableKeys ?? []).filter(
        (k: any) => k.variant_id === variantId || k.variant_id === null,
      ).length;

      if (matchingCount < totalQty) {
        return {
          ok: false,
          error:
            matchingCount === 0
              ? `"${item.productName}" is currently out of stock.`
              : `Insufficient digital keys for "${item.productName}": requested ${totalQty}, only ${matchingCount} available.`,
        };
      }
    }

    // 2. Digital Download products must have at least 1 active download asset
    if (
      dp &&
      (dp.delivery_mode === "file_download" ||
        dp.delivery_mode === "external_link" ||
        dp.delivery_mode === "hybrid")
    ) {
      const { data: assets } = await admin
        .from("digital_download_assets")
        .select("id, variant_id")
        .eq("product_id", item.productId)
        .eq("is_active", true);

      const matchingAssets = (assets ?? []).filter(
        (a: any) => a.variant_id === variantId || a.variant_id === null,
      );
      if (matchingAssets.length === 0) {
        return {
          ok: false,
          error: `"${item.productName}" does not have an active download configured right now.`,
        };
      }
    }

    // 3. Legacy product_codes variants (if no digital_products row)
    if (!dp && item.stockType === "codes") {
      const { data: availableLegacy } = await admin
        .from("product_codes")
        .select("id")
        .eq("variant_id", variantId)
        .eq("is_used", false);

      const legacyCount = (availableLegacy ?? []).length;
      if (legacyCount < totalQty) {
        return {
          ok: false,
          error:
            legacyCount === 0
              ? `"${item.productName} (${item.variantName})" is currently out of stock.`
              : `Insufficient codes for "${item.productName}": requested ${totalQty}, only ${legacyCount} available.`,
        };
      }
    }

    // 4. Limited stock variants
    if (item.stockType === "limited") {
      const stockQty = Number(item.stockQuantity ?? 0);
      if (stockQty < totalQty) {
        return {
          ok: false,
          error:
            stockQty <= 0
              ? `"${item.productName} (${item.variantName})" is out of stock.`
              : `Only ${stockQty} units left for "${item.productName} (${item.variantName})".`,
        };
      }
    }
  }

  return { ok: true };
}

async function logFulfillment(
  admin: AdminClient,
  opts: {
    orderId: string;
    orderItemId?: string | null;
    triggerSource: TriggerSource;
    status: "started" | "succeeded" | "failed" | "skipped";
    message: string;
    metadata?: Record<string, any>;
    createdBy?: string | null;
  },
) {
  try {
    await admin.from("fulfillment_logs").insert({
      order_id: opts.orderId,
      order_item_id: opts.orderItemId ?? null,
      trigger_source: opts.triggerSource,
      status: opts.status,
      message: opts.message,
      metadata: opts.metadata ?? {},
      created_by: opts.createdBy ?? null,
    });
  } catch (err) {
    console.error("[fulfillment_logs] write error:", err);
  }
}

export async function dispatchOrderDeliveryEmail(opts: {
  admin: AdminClient;
  orderId: string;
  forceRetry?: boolean;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const { admin, orderId, forceRetry = false } = opts;

  const { data: order } = await admin
    .from("orders")
    .select("id, order_number, user_id, final_amount, delivery_details, user:users(email, full_name)")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { sent: false, error: "Order not found" };

  const recipientEmail =
    (order as any)?.user?.email || (order as any)?.delivery_details?.contactEmail;
  if (!recipientEmail) {
    return { sent: false, error: "Customer email not found" };
  }

  const { data: deliveries } = await admin
    .from("digital_deliveries")
    .select("*, product:products(name), variant:product_variants(variant_name)")
    .eq("order_id", orderId)
    .eq("status", "delivered");

  const keyDeliveries = (deliveries ?? []).filter((d: any) => d.delivery_type === "digital_key");
  const downloadDeliveries = (deliveries ?? []).filter(
    (d: any) => d.delivery_type === "digital_download",
  );

  // If no digital_deliveries exist (legacy non-digital order), fall back to standard completed email
  if (keyDeliveries.length === 0 && downloadDeliveries.length === 0) {
    await sendOrderStatusEmail(
      recipientEmail,
      order.order_number || order.id,
      "completed",
      Number(order.final_amount || 0),
    );
    return { sent: true };
  }

  const baseUrl = getPublicBaseUrl();
  const emailType: "digital_key" | "digital_download" | "mixed" =
    keyDeliveries.length > 0 && downloadDeliveries.length > 0
      ? "mixed"
      : keyDeliveries.length > 0
        ? "digital_key"
        : "digital_download";

  // Check duplicate prevention in email_delivery_logs
  const { data: existingLog } = await admin
    .from("email_delivery_logs")
    .select("*")
    .eq("order_id", orderId)
    .eq("email_type", emailType)
    .maybeSingle();

  if (existingLog && existingLog.status === "sent" && !forceRetry) {
    return { sent: false, skipped: true };
  }

  let emailResult: { success: boolean; messageId?: string; error?: string } = { success: true };

  // Send key delivery email if any keys exist
  if (keyDeliveries.length > 0) {
    const groupedKeys = new Map<string, DigitalKeyEmailItem>();
    for (const d of keyDeliveries) {
      const groupKey = `${d.order_item_id}:${d.product_id}`;
      const existing = groupedKeys.get(groupKey);
      const keyVal = d.delivered_key_snapshot || "";
      if (existing) {
        if (keyVal) existing.keys.push(keyVal);
      } else {
        groupedKeys.set(groupKey, {
          productName: d.product?.name || "Digital Product",
          variantName: d.variant?.variant_name || "Standard",
          quantity: 1,
          keys: keyVal ? [keyVal] : [],
          instructions: d.instructions_snapshot,
        });
      }
    }
    for (const item of groupedKeys.values()) {
      item.quantity = item.keys.length || 1;
    }

    emailResult = await sendDigitalKeyDeliveryEmail({
      email: recipientEmail,
      customerName: (order as any)?.user?.full_name,
      orderId: order.id,
      orderNumber: order.order_number || order.id,
      amount: Number(order.final_amount || 0),
      items: Array.from(groupedKeys.values()),
      baseUrl,
    });
  }

  // Send download delivery email if any downloads exist
  if (downloadDeliveries.length > 0) {
    const dlItems: DigitalDownloadEmailItem[] = downloadDeliveries.map((d: any) => ({
      productName: d.product?.name || "Digital Download",
      variantName: d.variant?.variant_name || "Standard",
      title: d.delivered_file_name_snapshot || "Digital Resource",
      assetType: d.delivered_file_path_snapshot ? "file" : "external_url",
      downloadUrl: d.delivered_file_path_snapshot
        ? `${baseUrl}/api/downloads/${d.id}`
        : null,
      externalUrl: d.delivered_url_snapshot || null,
      fileName: d.delivered_file_name_snapshot || null,
      instructions: d.instructions_snapshot || null,
    }));

    const dlResult = await sendDigitalDownloadDeliveryEmail({
      email: recipientEmail,
      customerName: (order as any)?.user?.full_name,
      orderId: order.id,
      orderNumber: order.order_number || order.id,
      amount: Number(order.final_amount || 0),
      items: dlItems,
      baseUrl,
    });

    if (!dlResult.success) emailResult = dlResult;
    else if (!emailResult.messageId) emailResult = dlResult;
  }

  const now = new Date().toISOString();
  const attempts = Number(existingLog?.attempts || 0) + 1;

  if (existingLog) {
    await admin
      .from("email_delivery_logs")
      .update({
        status: emailResult.success ? "sent" : "failed",
        provider_message_id: emailResult.messageId ?? existingLog.provider_message_id,
        attempts,
        last_error: emailResult.success ? null : (emailResult.error ?? "Email send failed"),
        sent_at: emailResult.success ? now : existingLog.sent_at,
        updated_at: now,
      })
      .eq("id", existingLog.id);
  } else {
    await admin.from("email_delivery_logs").insert({
      order_id: orderId,
      customer_id: order.user_id,
      recipient_email: recipientEmail,
      email_type: emailType,
      status: emailResult.success ? "sent" : "failed",
      provider_message_id: emailResult.messageId ?? null,
      attempts,
      last_error: emailResult.success ? null : (emailResult.error ?? "Email send failed"),
      sent_at: emailResult.success ? now : null,
    });
  }

  if (emailResult.success) {
    await admin.from("orders").update({ email_sent_at: now }).eq("id", orderId);
  }

  return {
    sent: emailResult.success,
    error: emailResult.error,
  };
}

export interface FulfillOrderResult {
  success: boolean;
  alreadyFulfilled?: boolean;
  hasManualItems?: boolean;
  errorCode?: string;
  error?: string;
  deliveredKeysCount: number;
  deliveredDownloadsCount: number;
}

/**
 * Idempotent, atomic order fulfillment engine.
 * Acquires an order-level fulfillment lock before allocating keys or download entitlements
 * so concurrent approvals / retries / checkouts can never double-deliver or double-email.
 */
export async function fulfillDigitalOrder(opts: {
  admin: AdminClient;
  orderId: string;
  triggerSource: TriggerSource;
  actorId?: string | null;
}): Promise<FulfillOrderResult> {
  const { admin, orderId, triggerSource, actorId = null } = opts;

  // 1. Acquire atomic order fulfillment lock
  const { data: lockAcquired, error: lockError } = await admin.rpc(
    "claim_order_fulfillment_lock",
    { p_order_id: orderId },
  );

  if (lockError) {
    console.error("[fulfillDigitalOrder] lock RPC error:", lockError.message);
    return {
      success: false,
      errorCode: "LOCK_ERROR",
      error: "Failed to acquire fulfillment lock",
      deliveredKeysCount: 0,
      deliveredDownloadsCount: 0,
    };
  }

  if (!lockAcquired) {
    await logFulfillment(admin, {
      orderId,
      triggerSource,
      status: "skipped",
      message: "Fulfillment skipped — order already fulfilled or currently processing.",
      createdBy: actorId,
    });
    return {
      success: true,
      alreadyFulfilled: true,
      deliveredKeysCount: 0,
      deliveredDownloadsCount: 0,
    };
  }

  await logFulfillment(admin, {
    orderId,
    triggerSource,
    status: "started",
    message: `Started fulfillment via ${triggerSource}`,
    createdBy: actorId,
  });

  try {
    const { data: order, error: orderErr } = await admin
      .from("orders")
      .select(
        `
        *,
        order_items(
          *,
          variant:product_variants(*, product:products(*))
        )
      `,
      )
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      throw new Error("Order not found");
    }

    const orderItems: any[] = order.order_items ?? [];
    if (orderItems.length === 0) {
      throw new Error("Order contains no items");
    }

    const productIds = Array.from(
      new Set(
        orderItems
          .map((oi) => oi.variant?.product_id || oi.variant?.product?.id)
          .filter(Boolean),
      ),
    );

    const [{ data: digitalConfigs }, { data: existingDeliveries }] = await Promise.all([
      productIds.length > 0
        ? admin.from("digital_products").select("*").in("product_id", productIds)
        : Promise.resolve({ data: [] as any[] }),
      admin.from("digital_deliveries").select("*").eq("order_id", orderId),
    ]);

    const digitalMap = new Map<string, any>(
      (digitalConfigs ?? []).map((dp: any) => [dp.product_id, dp]),
    );
    const existingList: any[] = existingDeliveries ?? [];

    let deliveredKeysCount = 0;
    let deliveredDownloadsCount = 0;
    let hasManualItems = false;
    let failedReason: string | null = null;
    let failedCode: string | undefined;

    for (const item of orderItems) {
      const variant = item.variant;
      const product = variant?.product;
      const productId = variant?.product_id || product?.id;
      if (!variant || !productId) {
        failedReason = "Order item references a missing product variant.";
        failedCode = "INVALID_ITEM";
        break;
      }

      const dp = digitalMap.get(productId);
      const itemExisting = existingList.filter((d) => d.order_item_id === item.id);
      const instructions =
        dp?.instructions || product?.delivery_instructions || null;
      const now = new Date().toISOString();

      if (dp) {
        // Digital Product (Category A or B)
        if (dp.auto_delivery_enabled === false && triggerSource === "wallet_checkout") {
          hasManualItems = true;
          continue;
        }

        const itemKeys: string[] = itemExisting
          .filter((d) => d.delivery_type === "digital_key" && d.delivered_key_snapshot)
          .map((d) => d.delivered_key_snapshot);

        // Allocate keys if key_inventory or hybrid
        if (dp.delivery_mode === "key_inventory" || dp.delivery_mode === "hybrid") {
          const needed = Math.max(0, Number(item.quantity || 1) - itemKeys.length);
          if (needed > 0) {
            const { data: claimed, error: claimErr } = await admin.rpc(
              "claim_digital_keys_atomic",
              {
                p_product_id: productId,
                p_variant_id: variant.id,
                p_quantity: needed,
                p_order_id: orderId,
                p_order_item_id: item.id,
                p_customer_id: order.user_id,
              },
            );

            if (claimErr || !claimed || claimed.length < needed) {
              failedCode = "INSUFFICIENT_DIGITAL_KEYS";
              failedReason = `Insufficient digital keys in inventory for "${product?.name || "product"}"`;
              break;
            }

            for (const row of claimed as { id: string; key_value: string }[]) {
              // Insert delivery snapshot row (unique constraint on digital_key_id guarantees 1-to-1)
              const { error: delErr } = await admin.from("digital_deliveries").insert({
                order_id: orderId,
                order_item_id: item.id,
                customer_id: order.user_id,
                product_id: productId,
                variant_id: variant.id,
                delivery_type: "digital_key",
                digital_key_id: row.id,
                delivered_key_snapshot: row.key_value,
                instructions_snapshot: instructions,
                status: "delivered",
                delivered_at: now,
              });
              if (delErr) {
                throw new Error(`Failed to record key delivery: ${delErr.message}`);
              }
              itemKeys.push(row.key_value);
              deliveredKeysCount++;
            }
          }
        }

        // Grant download assets if file_download, external_link, or hybrid
        if (
          dp.delivery_mode === "file_download" ||
          dp.delivery_mode === "external_link" ||
          dp.delivery_mode === "hybrid"
        ) {
          const { data: allAssets } = await admin
            .from("digital_download_assets")
            .select("*")
            .eq("product_id", productId)
            .eq("is_active", true);

          const matchingAssets = (allAssets ?? []).filter(
            (a: any) => a.variant_id === variant.id || a.variant_id === null,
          );

          if (matchingAssets.length === 0) {
            failedCode = "NO_DOWNLOAD_ASSET";
            failedReason = `No active downloadable files or access links found for "${product?.name || "product"}"`;
            break;
          }

          for (const asset of matchingAssets) {
            const alreadyGranted = itemExisting.some(
              (d) =>
                d.delivery_type === "digital_download" &&
                d.download_asset_id === asset.id,
            );
            if (alreadyGranted) continue;

            const { error: dlInsErr } = await admin
              .from("digital_deliveries")
              .insert({
                order_id: orderId,
                order_item_id: item.id,
                customer_id: order.user_id,
                product_id: productId,
                variant_id: variant.id,
                delivery_type: "digital_download",
                download_asset_id: asset.id,
                delivered_url_snapshot: asset.external_url ?? null,
                delivered_file_path_snapshot: asset.storage_path ?? null,
                delivered_file_name_snapshot:
                  asset.file_name || asset.title || "Download",
                delivered_mime_type_snapshot: asset.mime_type ?? null,
                delivered_file_size_snapshot: asset.file_size ?? null,
                delivered_version: asset.version ?? 1,
                instructions_snapshot: instructions,
                status: "delivered",
                delivered_at: now,
              });

            if (dlInsErr) {
              throw new Error(`Failed to record download delivery: ${dlInsErr.message}`);
            }
            deliveredDownloadsCount++;
          }
        }

        await admin
          .from("order_items")
          .update({
            status: "delivered",
            delivered_code: itemKeys.length > 0 ? itemKeys.join("\n") : item.delivered_code,
            updated_at: now,
          })
          .eq("id", item.id);
      } else if (variant.stock_type === "codes") {
        // Legacy product_codes inventory
        const existingItemKeys = itemExisting
          .filter((d) => d.delivery_type === "digital_key")
          .map((d) => d.delivered_key_snapshot);

        if (existingItemKeys.length === 0 && !item.delivered_code) {
          const { data: claimedCodes, error: claimErr } = await admin.rpc(
            "claim_product_codes_atomic",
            {
              p_variant_id: variant.id,
              p_quantity: item.quantity,
              p_order_id: orderId,
            },
          );

          if (claimErr || !claimedCodes || claimedCodes.length < item.quantity) {
            failedCode = "INSUFFICIENT_DIGITAL_KEYS";
            failedReason = `Insufficient codes for "${product?.name || "product"}"`;
            break;
          }

          for (const codeVal of claimedCodes as string[]) {
            await admin.from("digital_deliveries").insert({
              order_id: orderId,
              order_item_id: item.id,
              customer_id: order.user_id,
              product_id: productId,
              variant_id: variant.id,
              delivery_type: "digital_key",
              delivered_key_snapshot: codeVal,
              instructions_snapshot: product?.delivery_instructions ?? null,
              status: "delivered",
              delivered_at: now,
            });
            deliveredKeysCount++;
          }

          await admin
            .from("order_items")
            .update({
              status: "delivered",
              delivered_code: claimedCodes.join(", "),
              updated_at: now,
            })
            .eq("id", item.id);
        } else {
          await admin
            .from("order_items")
            .update({ status: "delivered", updated_at: now })
            .eq("id", item.id);
        }
      } else {
        // Standard unlimited / limited product
        if (product?.requires_manual_delivery && triggerSource === "wallet_checkout") {
          hasManualItems = true;
          continue;
        }
        if (variant.stock_type === "limited" && item.status !== "delivered") {
          const newQty = Math.max(0, Number(variant.stock_quantity || 0) - Number(item.quantity || 1));
          await admin
            .from("product_variants")
            .update({ stock_quantity: newQty })
            .eq("id", variant.id);
        }
        await admin
          .from("order_items")
          .update({ status: "delivered", updated_at: now })
          .eq("id", item.id);
      }
    }

    if (failedReason) {
      await admin
        .from("orders")
        .update({
          fulfillment_status: "failed",
          status: triggerSource === "wallet_checkout" ? "delivery_failed" : order.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      await logFulfillment(admin, {
        orderId,
        triggerSource,
        status: "failed",
        message: failedReason,
        metadata: { errorCode: failedCode },
        createdBy: actorId,
      });

      return {
        success: false,
        errorCode: failedCode,
        error: failedReason,
        deliveredKeysCount,
        deliveredDownloadsCount,
      };
    }

    const now = new Date().toISOString();
    if (hasManualItems) {
      await admin
        .from("orders")
        .update({
          fulfillment_status: "partial",
          status: "processing",
          updated_at: now,
        })
        .eq("id", orderId);

      await logFulfillment(admin, {
        orderId,
        triggerSource,
        status: "succeeded",
        message: "Auto items delivered; awaiting manual processing for manual-delivery items.",
        metadata: { deliveredKeysCount, deliveredDownloadsCount },
        createdBy: actorId,
      });

      await dispatchOrderDeliveryEmail({ admin, orderId });

      return {
        success: true,
        hasManualItems: true,
        deliveredKeysCount,
        deliveredDownloadsCount,
      };
    }

    await admin
      .from("orders")
      .update({
        status: "completed",
        payment_status: "paid",
        fulfillment_status: "fulfilled",
        fulfilled_at: now,
        updated_at: now,
      })
      .eq("id", orderId);

    await logFulfillment(admin, {
      orderId,
      triggerSource,
      status: "succeeded",
      message: `Order fulfilled successfully (${deliveredKeysCount} key(s), ${deliveredDownloadsCount} download(s)).`,
      metadata: { deliveredKeysCount, deliveredDownloadsCount },
      createdBy: actorId,
    });

    await dispatchOrderDeliveryEmail({ admin, orderId });

    return {
      success: true,
      deliveredKeysCount,
      deliveredDownloadsCount,
    };
  } catch (err: any) {
    console.error("[fulfillDigitalOrder] unexpected error:", err?.message);
    await admin
      .from("orders")
      .update({
        fulfillment_status: "failed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    await logFulfillment(admin, {
      orderId,
      triggerSource,
      status: "failed",
      message: err?.message || "Unexpected fulfillment error",
      createdBy: actorId,
    });

    return {
      success: false,
      errorCode: "FULFILLMENT_ERROR",
      error: err?.message || "Fulfillment failed",
      deliveredKeysCount: 0,
      deliveredDownloadsCount: 0,
    };
  }
}
