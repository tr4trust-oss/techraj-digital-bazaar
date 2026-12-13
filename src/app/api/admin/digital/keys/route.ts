import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { buildSchemaMissingPayload, isSchemaMissingError } from "@/lib/digitalSchema";

async function syncVariantStockCount(admin: any, productId: string, variantId?: string | null) {
  if (!variantId) return;
  const { data: variant } = await admin
    .from("product_variants")
    .select("id, stock_type")
    .eq("id", variantId)
    .maybeSingle();

  if (!variant || variant.stock_type !== "codes") return;

  const { data: keys } = await admin
    .from("digital_keys")
    .select("id, variant_id")
    .eq("product_id", productId)
    .eq("status", "available");

  const availableCount = (keys ?? []).filter(
    (k: any) => k.variant_id === variantId || k.variant_id === null,
  ).length;

  await admin
    .from("product_variants")
    .update({ stock_quantity: availableCount })
    .eq("id", variantId);
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId");
    const variantId = searchParams.get("variantId");
    const status = searchParams.get("status");
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    let query = admin
      .from("digital_keys")
      .select("*")
      .order("created_at", { ascending: false });

    if (productId && productId !== "all") query = query.eq("product_id", productId);
    if (variantId && variantId !== "all") query = query.eq("variant_id", variantId);

    const { data: rawKeys, error } = await query;
    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json({
          keys: [],
          counts: { all: 0, available: 0, reserved: 0, sold: 0 },
          ...buildSchemaMissingPayload(["digital_keys"]),
        });
      }
      throw error;
    }

    const baseRows = rawKeys ?? [];

    // Hydrate relations safely without relying on PostgREST FK join cache
    const productIds = Array.from(new Set(baseRows.map((k: any) => k.product_id).filter(Boolean)));
    const variantIds = Array.from(new Set(baseRows.map((k: any) => k.variant_id).filter(Boolean)));
    const customerIds = Array.from(new Set(baseRows.map((k: any) => k.customer_id).filter(Boolean)));
    const orderIds = Array.from(new Set(baseRows.map((k: any) => k.order_id).filter(Boolean)));

    const [prodRes, varRes, custRes, ordRes] = await Promise.all([
      productIds.length > 0
        ? admin.from("products").select("id, name, slug, featured_image").in("id", productIds)
        : Promise.resolve({ data: [] as any[] }),
      variantIds.length > 0
        ? admin.from("product_variants").select("id, variant_name").in("id", variantIds)
        : Promise.resolve({ data: [] as any[] }),
      customerIds.length > 0
        ? admin.from("users").select("id, full_name, email").in("id", customerIds)
        : Promise.resolve({ data: [] as any[] }),
      orderIds.length > 0
        ? admin.from("orders").select("id, order_number").in("id", orderIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const productMap = new Map<string, any>((prodRes.data ?? []).map((p: any) => [p.id, p]));
    const variantMap = new Map<string, any>((varRes.data ?? []).map((v: any) => [v.id, v]));
    const customerMap = new Map<string, any>((custRes.data ?? []).map((u: any) => [u.id, u]));
    const orderMap = new Map<string, any>((ordRes.data ?? []).map((o: any) => [o.id, o]));

    const hydratedList = baseRows.map((k: any) => ({
      ...k,
      product: k.product_id ? productMap.get(k.product_id) ?? null : null,
      variant: k.variant_id ? variantMap.get(k.variant_id) ?? null : null,
      customer: k.customer_id ? customerMap.get(k.customer_id) ?? null : null,
      order: k.order_id ? orderMap.get(k.order_id) ?? null : null,
    }));

    const counts = {
      all: hydratedList.length,
      available: hydratedList.filter((k: any) => k.status === "available").length,
      reserved: hydratedList.filter((k: any) => k.status === "reserved").length,
      sold: hydratedList.filter((k: any) => k.status === "sold").length,
    };

    let filtered = hydratedList;
    if (status && status !== "all") {
      filtered = filtered.filter((k: any) => k.status === status);
    }
    if (search) {
      filtered = filtered.filter((k: any) => {
        const keyMatch = String(k.key_value || "").toLowerCase().includes(search);
        const orderMatch = String(k.order?.order_number || "").toLowerCase().includes(search);
        const emailMatch = String(k.customer?.email || "").toLowerCase().includes(search);
        const prodMatch = String(k.product?.name || "").toLowerCase().includes(search);
        return keyMatch || orderMatch || emailMatch || prodMatch;
      });
    }

    return NextResponse.json({
      schemaMissing: false,
      keys: filtered.slice(0, 500),
      counts,
    });
  } catch (error: any) {
    console.error("[admin/digital/keys] GET error:", error?.message);
    return NextResponse.json(
      { error: error?.message || "Failed to load digital keys" },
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
    const { productId, variantId = null, keysText, keys, notes = null } = body;

    if (!productId || typeof productId !== "string") {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }

    // Parse raw keys from array or multiline/CSV text
    const parsedEntries: { key: string; note: string | null }[] = [];
    if (Array.isArray(keys)) {
      for (const k of keys) {
        if (typeof k === "string" && k.trim()) {
          parsedEntries.push({ key: k.trim(), note: notes });
        }
      }
    } else if (typeof keysText === "string") {
      const lines = keysText.split(/\r?\n/);
      for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx].trim();
        if (!line) continue;
        const lower = line.toLowerCase();
        if (
          idx === 0 &&
          (lower === "key" ||
            lower === "code" ||
            lower === "key_value" ||
            lower.startsWith("key,") ||
            lower.startsWith("code,"))
        ) {
          continue;
        }
        if (line.includes(",")) {
          const [rawKey, ...rest] = line.split(",");
          const cleanedKey = rawKey.replace(/^["']|["']$/g, "").trim();
          const cleanedNote = rest.join(",").replace(/^["']|["']$/g, "").trim();
          if (cleanedKey) {
            parsedEntries.push({ key: cleanedKey, note: cleanedNote || notes });
          }
        } else {
          parsedEntries.push({ key: line, note: notes });
        }
      }
    }

    if (parsedEntries.length === 0) {
      return NextResponse.json(
        { error: "Please enter at least one valid digital key." },
        { status: 400 },
      );
    }

    if (parsedEntries.length > 1000) {
      return NextResponse.json({ error: "Maximum 1,000 keys per upload batch." }, { status: 400 });
    }

    // Ensure digital_products row exists
    const { data: foundDp, error: dpFindErr } = await admin
      .from("digital_products")
      .select("id")
      .eq("product_id", productId)
      .maybeSingle();

    if (dpFindErr) throw dpFindErr;

    let dp = foundDp;
    if (!dp) {
      const { data: createdDp, error: dpErr } = await admin
        .from("digital_products")
        .insert({
          product_id: productId,
          category_type: "gift_card_key",
          delivery_mode: "key_inventory",
          auto_delivery_enabled: true,
          low_stock_threshold: 3,
        })
        .select("id")
        .single();
      if (dpErr) throw dpErr;
      dp = createdDp;
    }

    // Check duplicates in existing DB + within submitted batch
    const { data: existingKeys, error: existingErr } = await admin
      .from("digital_keys")
      .select("key_value")
      .eq("product_id", productId);

    if (existingErr) throw existingErr;

    const existingSet = new Set<string>(
      (existingKeys ?? []).map((k: any) => String(k.key_value).trim()),
    );
    const seenInBatch = new Set<string>();
    const skippedDuplicates: string[] = [];
    const toInsert: any[] = [];

    for (const entry of parsedEntries) {
      const val = entry.key;
      if (val.length > 500) {
        return NextResponse.json({ error: "Key value exceeds 500 characters." }, { status: 400 });
      }
      if (existingSet.has(val) || seenInBatch.has(val)) {
        skippedDuplicates.push(val);
        continue;
      }
      seenInBatch.add(val);
      toInsert.push({
        digital_product_id: dp.id,
        product_id: productId,
        variant_id: variantId || null,
        key_value: val,
        status: "available",
        notes: entry.note,
      });
    }

    if (toInsert.length > 0) {
      const { error: insertErr } = await admin.from("digital_keys").insert(toInsert);
      if (insertErr) throw insertErr;
    }

    await syncVariantStockCount(admin, productId, variantId);

    return NextResponse.json({
      success: true,
      addedCount: toInsert.length,
      duplicateCount: skippedDuplicates.length,
      skippedDuplicates: skippedDuplicates.slice(0, 20),
    });
  } catch (error: any) {
    console.error("[admin/digital/keys] POST error:", error?.message);
    if (isSchemaMissingError(error)) {
      const payload = buildSchemaMissingPayload(["digital_products", "digital_keys"]);
      return NextResponse.json({ error: payload.schemaMessage, ...payload }, { status: 500 });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to add digital keys" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const { searchParams } = new URL(request.url);
    let keyId = searchParams.get("id");
    if (!keyId) {
      const body = await request.json().catch(() => ({}));
      keyId = body?.id;
    }

    if (!keyId) {
      return NextResponse.json({ error: "Key ID is required" }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await admin
      .from("digital_keys")
      .select("id, status, product_id, variant_id")
      .eq("id", keyId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existing) {
      return NextResponse.json({ error: "Digital key not found" }, { status: 404 });
    }

    if (existing.status !== "available") {
      return NextResponse.json(
        { error: "Cannot delete a reserved or sold digital key for audit safety." },
        { status: 409 },
      );
    }

    const { error: delErr } = await admin.from("digital_keys").delete().eq("id", keyId);
    if (delErr) throw delErr;

    await syncVariantStockCount(admin, existing.product_id, existing.variant_id);

    return NextResponse.json({ success: true, deletedId: keyId });
  } catch (error: any) {
    console.error("[admin/digital/keys] DELETE error:", error?.message);
    if (isSchemaMissingError(error)) {
      const payload = buildSchemaMissingPayload(["digital_keys"]);
      return NextResponse.json({ error: payload.schemaMessage, ...payload }, { status: 500 });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to delete digital key" },
      { status: 500 },
    );
  }
}
