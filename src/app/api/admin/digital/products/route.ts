import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { buildSchemaMissingPayload, isSchemaMissingError } from "@/lib/digitalSchema";

const DEFAULT_DIGITAL_IMAGE =
  "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&h=600&fit=crop";

function normalizeImageUrl(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  return null;
}

export async function GET() {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const [
      catRes,
      prodRes,
      varRes,
      dpRes,
      keyRes,
      assetRes,
      delRes,
      logRes,
      ordRes,
    ] = await Promise.all([
      admin.from("categories").select("*").order("sort_order", { ascending: true }),
      admin.from("products").select("*").order("created_at", { ascending: false }),
      admin.from("product_variants").select("*").order("sort_order", { ascending: true }),
      admin.from("digital_products").select("*"),
      admin.from("digital_keys").select("id, product_id, variant_id, status"),
      admin.from("digital_download_assets").select("id, product_id, is_active"),
      admin.from("digital_deliveries").select("id, order_id, product_id, delivery_type, status"),
      admin.from("fulfillment_logs").select("id, status"),
      admin.from("orders").select("id, final_amount, payment_status, status, fulfillment_status"),
    ]);

    const missingTables: string[] = [];
    const tableChecks: [string, any][] = [
      ["categories", catRes.error],
      ["products", prodRes.error],
      ["product_variants", varRes.error],
      ["digital_products", dpRes.error],
      ["digital_keys", keyRes.error],
      ["digital_download_assets", assetRes.error],
      ["digital_deliveries", delRes.error],
      ["fulfillment_logs", logRes.error],
    ];
    for (const [tableName, err] of tableChecks) {
      if (isSchemaMissingError(err)) {
        missingTables.push(tableName);
      }
    }

    const categories = catRes.data ?? [];
    const products = prodRes.data ?? [];
    const variants = varRes.data ?? [];
    const digitalConfigs = dpRes.data ?? [];
    const allKeys = keyRes.data ?? [];
    const allAssets = assetRes.data ?? [];
    const deliveries = delRes.data ?? [];
    const fulfillmentLogs = logRes.data ?? [];
    const orders = ordRes.data ?? [];

    const categoryById = new Map<string, any>(categories.map((c: any) => [c.id, c]));
    const configByProduct = new Map<string, any>(
      digitalConfigs.map((dc: any) => [dc.product_id, dc]),
    );
    const variantsByProduct = new Map<string, any[]>();
    for (const v of variants) {
      const arr = variantsByProduct.get(v.product_id) ?? [];
      arr.push(v);
      variantsByProduct.set(v.product_id, arr);
    }

    const keyStatsByProduct = new Map<
      string,
      { available: number; reserved: number; sold: number }
    >();
    const keyStatsByVariant = new Map<
      string,
      { available: number; reserved: number; sold: number }
    >();

    for (const k of allKeys) {
      const pStats = keyStatsByProduct.get(k.product_id) ?? {
        available: 0,
        reserved: 0,
        sold: 0,
      };
      if (k.status === "available") pStats.available++;
      else if (k.status === "reserved") pStats.reserved++;
      else if (k.status === "sold") pStats.sold++;
      keyStatsByProduct.set(k.product_id, pStats);

      if (k.variant_id) {
        const vStats = keyStatsByVariant.get(k.variant_id) ?? {
          available: 0,
          reserved: 0,
          sold: 0,
        };
        if (k.status === "available") vStats.available++;
        else if (k.status === "reserved") vStats.reserved++;
        else if (k.status === "sold") vStats.sold++;
        keyStatsByVariant.set(k.variant_id, vStats);
      }
    }

    const assetsByProduct = new Map<string, number>();
    for (const a of allAssets) {
      if (a.is_active) {
        assetsByProduct.set(a.product_id, (assetsByProduct.get(a.product_id) ?? 0) + 1);
      }
    }

    const enrichedProducts = products.map((p: any) => {
      const dp = configByProduct.get(p.id) ?? null;
      const cat = p.category_id ? categoryById.get(p.category_id) ?? null : null;
      const prodVariants = (variantsByProduct.get(p.id) ?? []).map((v: any) => ({
        ...v,
        keyStats: keyStatsByVariant.get(v.id) ?? { available: 0, reserved: 0, sold: 0 },
      }));
      const keyStats = keyStatsByProduct.get(p.id) ?? {
        available: 0,
        reserved: 0,
        sold: 0,
      };
      const activeAssetsCount = assetsByProduct.get(p.id) ?? 0;
      const threshold = dp?.low_stock_threshold ?? 3;
      const usesKeys =
        dp && (dp.delivery_mode === "key_inventory" || dp.delivery_mode === "hybrid");
      const isOutOfStock = Boolean(usesKeys && keyStats.available === 0);
      const isLowStock = Boolean(
        usesKeys && keyStats.available > 0 && keyStats.available <= threshold,
      );

      return {
        ...p,
        category: cat
          ? { id: cat.id, name: cat.name, slug: cat.slug, category_kind: cat.category_kind }
          : null,
        digital_product: dp,
        variants: prodVariants,
        keyStats,
        activeAssetsCount,
        isOutOfStock,
        isLowStock,
      };
    });

    const digitalProductsList = enrichedProducts.filter((p: any) =>
      Boolean(p.digital_product),
    );
    const totalAvailableKeys = allKeys.filter((k: any) => k.status === "available").length;
    const totalReservedKeys = allKeys.filter((k: any) => k.status === "reserved").length;
    const totalSoldKeys = allKeys.filter((k: any) => k.status === "sold").length;
    const lowStockAlerts = digitalProductsList.filter(
      (p: any) => p.isLowStock || p.isOutOfStock,
    );

    const digitalProductIds = new Set(digitalProductsList.map((p: any) => p.id));
    const deliveredOrders = new Set(
      deliveries
        .filter((d: any) => d.status === "delivered" && digitalProductIds.has(d.product_id))
        .map((d: any) => d.order_id),
    );
    const totalDigitalSales = orders
      .filter((o: any) => o.payment_status === "paid" && deliveredOrders.has(o.id))
      .reduce((sum: number, o: any) => sum + Number(o.final_amount || 0), 0);

    const successfulDeliveries = deliveries.filter(
      (d: any) => d.status === "delivered",
    ).length;
    const failedDeliveries = fulfillmentLogs.filter(
      (l: any) => l.status === "failed",
    ).length;

    return NextResponse.json({
      ...(missingTables.length > 0 ? buildSchemaMissingPayload(missingTables) : { schemaMissing: false }),
      categories,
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
    return NextResponse.json(
      { error: error?.message || "Failed to fetch digital products" },
      { status: 500 },
    );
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

    const safeImage = normalizeImageUrl(featuredImage);
    let productId = existingProductId as string | undefined;
    let createdNewProductId: string | undefined;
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
          featured_image: safeImage || DEFAULT_DIGITAL_IMAGE,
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
      createdNewProductId = newProd.id;

      const stockType =
        deliveryMode === "key_inventory" || deliveryMode === "hybrid"
          ? "codes"
          : "unlimited";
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
            originalPrice && Number(originalPrice) > numPrice
              ? Number(originalPrice)
              : null,
          stock_type: stockType,
          stock_quantity: stockType === "codes" ? 0 : 99,
          is_active: true,
          sort_order: 1,
        })
        .select()
        .single();

      if (varErr) {
        await admin.from("products").delete().eq("id", createdNewProductId);
        throw varErr;
      }
      createdVariantId = newVar?.id;
    } else if (safeImage) {
      await admin
        .from("products")
        .update({
          featured_image: safeImage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId);
    }

    const { data: existingDp, error: dpFetchErr } = await admin
      .from("digital_products")
      .select("*")
      .eq("product_id", productId)
      .maybeSingle();

    if (dpFetchErr) {
      if (createdNewProductId) {
        await admin.from("products").delete().eq("id", createdNewProductId);
      }
      throw dpFetchErr;
    }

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
      if (error) {
        if (createdNewProductId) {
          await admin.from("products").delete().eq("id", createdNewProductId);
        }
        throw error;
      }
      dpRecord = data;
    } else {
      const { data, error } = await admin
        .from("digital_products")
        .insert(payload)
        .select()
        .single();
      if (error) {
        if (createdNewProductId) {
          await admin.from("products").delete().eq("id", createdNewProductId);
        }
        throw error;
      }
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
    if (isSchemaMissingError(error)) {
      const schemaPayload = buildSchemaMissingPayload(["digital_products"]);
      return NextResponse.json(
        { error: schemaPayload.schemaMessage, ...schemaPayload },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: error?.message || "Failed to save digital product" },
      { status: 500 },
    );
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

    const now = new Date().toISOString();

    // 1. Update products fields if supplied (image, name, description, instructions, price)
    const productUpdates: Record<string, any> = {};
    if (updates?.featuredImage !== undefined || updates?.featured_image !== undefined) {
      const rawImg = updates.featuredImage ?? updates.featured_image;
      const safeImg = normalizeImageUrl(rawImg);
      productUpdates.featured_image = safeImg || DEFAULT_DIGITAL_IMAGE;
    }
    if (typeof updates?.name === "string" && updates.name.trim().length >= 2) {
      productUpdates.name = updates.name.trim();
    }
    if (typeof updates?.description === "string") {
      productUpdates.description = updates.description.trim();
    }
    if (updates?.instructions !== undefined) {
      productUpdates.delivery_instructions = updates.instructions || null;
    }
    if (updates?.price !== undefined && Number.isFinite(Number(updates.price))) {
      const numPrice = Math.max(0, Number(updates.price));
      productUpdates.min_price = numPrice;
      productUpdates.max_price = numPrice;

      const { data: firstVar } = await admin
        .from("product_variants")
        .select("id")
        .eq("product_id", productId)
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (firstVar?.id) {
        await admin
          .from("product_variants")
          .update({ price: numPrice })
          .eq("id", firstVar.id);
      }
    }

    if (Object.keys(productUpdates).length > 0) {
      productUpdates.updated_at = now;
      const { error: prodUpdErr } = await admin
        .from("products")
        .update(productUpdates)
        .eq("id", productId);
      if (prodUpdErr) throw prodUpdErr;
    }

    // 2. Update digital_products config if any digital fields were supplied
    const dpUpdates: Record<string, any> = {};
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

    let result = null;
    if (Object.keys(dpUpdates).length > 0) {
      dpUpdates.updated_at = now;

      const { data: existingDp, error: dpFindErr } = await admin
        .from("digital_products")
        .select("id")
        .eq("product_id", productId)
        .maybeSingle();

      if (dpFindErr) throw dpFindErr;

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
    }

    return NextResponse.json({ success: true, digitalProduct: result });
  } catch (error: any) {
    console.error("[admin/digital/products] PATCH error:", error?.message);
    if (isSchemaMissingError(error)) {
      const schemaPayload = buildSchemaMissingPayload(["digital_products"]);
      return NextResponse.json(
        { error: schemaPayload.schemaMessage, ...schemaPayload },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: error?.message || "Failed to update digital configuration" },
      { status: 500 },
    );
  }
}
