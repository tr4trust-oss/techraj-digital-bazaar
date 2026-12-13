import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";

export async function GET() {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const [
      { data: categories },
      { data: products },
      { data: variants },
      { data: digitalConfigs },
      { data: allKeys },
      { data: allAssets },
      { data: deliveries },
      { data: fulfillmentLogs },
      { data: orders },
    ] = await Promise.all([
      admin.from("categories").select("*").order("sort_order", { ascending: true }),
      admin.from("products").select("*, category:categories(id, name, slug, category_kind)").order("created_at", { ascending: false }),
      admin.from("product_variants").select("*").order("sort_order", { ascending: true }),
      admin.from("digital_products").select("*"),
      admin.from("digital_keys").select("id, product_id, variant_id, status"),
      admin.from("digital_download_assets").select("id, product_id, is_active"),
      admin.from("digital_deliveries").select("id, product_id, delivery_type, status"),
      admin.from("fulfillment_logs").select("id, status"),
      admin.from("orders").select("id, final_amount, payment_status, status, fulfillment_status"),
    ]);

    const configByProduct = new Map<string, any>(
      (digitalConfigs ?? []).map((dc: any) => [dc.product_id, dc]),
    );
    const variantsByProduct = new Map<string, any[]>();
    for (const v of variants ?? []) {
      const arr = variantsByProduct.get(v.product_id) ?? [];
      arr.push(v);
      variantsByProduct.set(v.product_id, arr);
    }

    const keyStatsByProduct = new Map<string, { available: number; reserved: number; sold: number }>();
    const keyStatsByVariant = new Map<string, { available: number; reserved: number; sold: number }>();

    for (const k of allKeys ?? []) {
      const pStats = keyStatsByProduct.get(k.product_id) ?? { available: 0, reserved: 0, sold: 0 };
      if (k.status === "available") pStats.available++;
      else if (k.status === "reserved") pStats.reserved++;
      else if (k.status === "sold") pStats.sold++;
      keyStatsByProduct.set(k.product_id, pStats);

      if (k.variant_id) {
        const vStats = keyStatsByVariant.get(k.variant_id) ?? { available: 0, reserved: 0, sold: 0 };
        if (k.status === "available") vStats.available++;
        else if (k.status === "reserved") vStats.reserved++;
        else if (k.status === "sold") vStats.sold++;
        keyStatsByVariant.set(k.variant_id, vStats);
      }
    }

    const assetsByProduct = new Map<string, number>();
    for (const a of allAssets ?? []) {
      if (a.is_active) {
        assetsByProduct.set(a.product_id, (assetsByProduct.get(a.product_id) ?? 0) + 1);
      }
    }

    const enrichedProducts = (products ?? []).map((p: any) => {
      const dp = configByProduct.get(p.id) ?? null;
      const prodVariants = (variantsByProduct.get(p.id) ?? []).map((v: any) => ({
        ...v,
        keyStats: keyStatsByVariant.get(v.id) ?? { available: 0, reserved: 0, sold: 0 },
      }));
      const keyStats = keyStatsByProduct.get(p.id) ?? { available: 0, reserved: 0, sold: 0 };
      const activeAssetsCount = assetsByProduct.get(p.id) ?? 0;
      const threshold = dp?.low_stock_threshold ?? 3;
      const usesKeys = dp && (dp.delivery_mode === "key_inventory" || dp.delivery_mode === "hybrid");
      const isOutOfStock = Boolean(usesKeys && keyStats.available === 0);
      const isLowStock = Boolean(usesKeys && keyStats.available > 0 && keyStats.available <= threshold);

      return {
        ...p,
        digital_product: dp,
        variants: prodVariants,
        keyStats,
        activeAssetsCount,
        isOutOfStock,
        isLowStock,
      };
    });

    const digitalProductsList = enrichedProducts.filter((p: any) => Boolean(p.digital_product));
    const totalAvailableKeys = (allKeys ?? []).filter((k: any) => k.status === "available").length;
    const totalReservedKeys = (allKeys ?? []).filter((k: any) => k.status === "reserved").length;
    const totalSoldKeys = (allKeys ?? []).filter((k: any) => k.status === "sold").length;
    const lowStockAlerts = digitalProductsList.filter((p: any) => p.isLowStock || p.isOutOfStock);

    const digitalProductIds = new Set(digitalProductsList.map((p: any) => p.id));
    const deliveredOrders = new Set(
      (deliveries ?? [])
        .filter((d: any) => d.status === "delivered" && digitalProductIds.has(d.product_id))
        .map((d: any) => d.order_id),
    );
    const totalDigitalSales = (orders ?? [])
      .filter((o: any) => o.payment_status === "paid" && deliveredOrders.has(o.id))
      .reduce((sum: number, o: any) => sum + Number(o.final_amount || 0), 0);

    const successfulDeliveries = (deliveries ?? []).filter((d: any) => d.status === "delivered").length;
    const failedDeliveries = (fulfillmentLogs ?? []).filter((l: any) => l.status === "failed").length;

    return NextResponse.json({
      categories: categories ?? [],
      products: enrichedProducts,
      digitalProducts: digitalProductsList,
      metrics: {
        totalDigitalProducts: digitalProductsList.length,
        availableKeys: totalAvailableKeys,
        reservedKeys: totalReservedKeys,
        soldKeys: totalSoldKeys,
        outOfStockCount: digitalProductsList.filter((p: any) => p.isOutOfStock).length,
        lowStockCount: digitalProductsList.filter((p: any) => p.isLowStock).length,
        lowStockAlerts: lowStockAlerts.map((p: any) => ({
          id: p.id,
          name: p.name,
          available: p.keyStats.available,
          threshold: p.digital_product?.low_stock_threshold ?? 3,
          isOutOfStock: p.isOutOfStock,
        })),
        totalDigitalSales,
        successfulDeliveries,
        failedDeliveries,
      },
    });
  } catch (error: any) {
    console.error("[admin/digital/products] GET error:", error?.message);
    return NextResponse.json({ error: "Failed to fetch digital products" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const body = await request.json();
    const {
      existingProductId,
      name,
      description,
      categoryId,
      featuredImage,
      price,
      originalPrice,
      variantName,
      categoryType = "gift_card_key",
      deliveryMode = "key_inventory",
      autoDeliveryEnabled = true,
      allowPartialFulfillment = false,
      lowStockThreshold = 3,
      instructions = null,
    } = body;

    let productId = existingProductId as string | undefined;
    let createdVariantId: string | undefined;

    if (!productId) {
      if (!name || typeof name !== "string" || name.trim().length < 2) {
        return NextResponse.json({ error: "Product title is required" }, { status: 400 });
      }
      const numPrice = Number(price);
      if (!Number.isFinite(numPrice) || numPrice < 0) {
        return NextResponse.json({ error: "Valid product price is required" }, { status: 400 });
      }

      // Resolve category if not provided
      let resolvedCategoryId = categoryId;
      if (!resolvedCategoryId) {
        const targetKind =
          categoryType === "software_download" ? "software_download" : "gift_card_key";
        const { data: cat } = await admin
          .from("categories")
          .select("id")
          .eq("category_kind", targetKind)
          .maybeSingle();
        resolvedCategoryId = cat?.id ?? null;
      }

      const baseSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const slug = `${baseSlug || "digital-product"}-${crypto.randomUUID().slice(0, 6)}`;

      const { data: newProd, error: prodErr } = await admin
        .from("products")
        .insert({
          name: name.trim(),
          slug,
          description: typeof description === "string" ? description.trim() : "",
          category_id: resolvedCategoryId,
          featured_image:
            typeof featuredImage === "string" && featuredImage.trim()
              ? featuredImage.trim()
              : "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&h=600&fit=crop",
          gallery_images: [],
          is_featured: true,
          is_active: true,
          has_variants: true,
          requires_manual_delivery: !autoDeliveryEnabled,
          delivery_instructions: instructions || null,
          ppom_enabled: false,
          legacy_variants_enabled: true,
          min_price: numPrice,
          max_price: numPrice,
        })
        .select()
        .single();

      if (prodErr || !newProd) {
        throw prodErr || new Error("Failed to create product");
      }
      productId = newProd.id;

      const stockType =
        deliveryMode === "key_inventory" || deliveryMode === "hybrid" ? "codes" : "unlimited";
      const { data: newVar, error: varErr } = await admin
        .from("product_variants")
        .insert({
          product_id: productId,
          variant_name:
            typeof variantName === "string" && variantName.trim()
              ? variantName.trim()
              : "Standard Digital Edition",
          price: numPrice,
          original_price:
            originalPrice && Number(originalPrice) > numPrice ? Number(originalPrice) : null,
          stock_type: stockType,
          stock_quantity: stockType === "codes" ? 0 : 99,
          is_active: true,
          sort_order: 1,
        })
        .select()
        .single();

      if (varErr) throw varErr;
      createdVariantId = newVar?.id;
    }

    const { data: existingDp } = await admin
      .from("digital_products")
      .select("*")
      .eq("product_id", productId)
      .maybeSingle();

    const payload = {
      product_id: productId,
      category_type: categoryType,
      delivery_mode: deliveryMode,
      auto_delivery_enabled: Boolean(autoDeliveryEnabled),
      allow_partial_fulfillment: Boolean(allowPartialFulfillment),
      low_stock_threshold: Math.max(0, Number(lowStockThreshold) || 3),
      instructions: instructions || null,
      updated_at: new Date().toISOString(),
    };

    let dpRecord: any;
    if (existingDp) {
      const { data, error } = await admin
        .from("digital_products")
        .update(payload)
        .eq("id", existingDp.id)
        .select()
        .single();
      if (error) throw error;
      dpRecord = data;
    } else {
      const { data, error } = await admin
        .from("digital_products")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      dpRecord = data;
    }

    return NextResponse.json({
      success: true,
      productId,
      variantId: createdVariantId ?? null,
      digitalProduct: dpRecord,
    });
  } catch (error: any) {
    console.error("[admin/digital/products] POST error:", error?.message);
    return NextResponse.json({ error: error?.message || "Failed to save digital product" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const body = await request.json();
    const { productId, updates } = body;
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const dpUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
    const allowed = [
      "category_type",
      "delivery_mode",
      "auto_delivery_enabled",
      "allow_partial_fulfillment",
      "low_stock_threshold",
      "instructions",
    ];
    for (const k of allowed) {
      if (updates?.[k] !== undefined) dpUpdates[k] = updates[k];
    }

    const { data: existingDp } = await admin
      .from("digital_products")
      .select("id")
      .eq("product_id", productId)
      .maybeSingle();

    let result;
    if (existingDp) {
      const { data, error } = await admin
        .from("digital_products")
        .update(dpUpdates)
        .eq("id", existingDp.id)
        .select()
        .single();
      if (error) throw error;
      result = data;
    } else {
      const { data, error } = await admin
        .from("digital_products")
        .insert({
          product_id: productId,
          category_type: updates?.category_type || "gift_card_key",
          delivery_mode: updates?.delivery_mode || "key_inventory",
          auto_delivery_enabled: updates?.auto_delivery_enabled ?? true,
          allow_partial_fulfillment: updates?.allow_partial_fulfillment ?? false,
          low_stock_threshold: updates?.low_stock_threshold ?? 3,
          instructions: updates?.instructions ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      result = data;
    }

    if (updates?.instructions !== undefined) {
      await admin
        .from("products")
        .update({ delivery_instructions: updates.instructions || null })
        .eq("id", productId);
    }

    return NextResponse.json({ success: true, digitalProduct: result });
  } catch (error: any) {
    console.error("[admin/digital/products] PATCH error:", error?.message);
    return NextResponse.json({ error: "Failed to update digital configuration" }, { status: 500 });
  }
}
