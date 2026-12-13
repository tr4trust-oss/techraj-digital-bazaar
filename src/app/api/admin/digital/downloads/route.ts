import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { buildSchemaMissingPayload, isSchemaMissingError } from "@/lib/digitalSchema";

function validateHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;
    const { admin } = ctx;

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId");

    let query = admin
      .from("digital_download_assets")
      .select("*")
      .order("created_at", { ascending: false });

    if (productId && productId !== "all") {
      query = query.eq("product_id", productId);
    }

    const { data: rawAssets, error } = await query;
    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json({
          assets: [],
          ...buildSchemaMissingPayload(["digital_download_assets"]),
        });
      }
      throw error;
    }

    const rows = rawAssets ?? [];
    const productIds = Array.from(new Set(rows.map((a: any) => a.product_id).filter(Boolean)));
    const variantIds = Array.from(new Set(rows.map((a: any) => a.variant_id).filter(Boolean)));

    const [prodRes, varRes] = await Promise.all([
      productIds.length > 0
        ? admin.from("products").select("id, name, slug, featured_image").in("id", productIds)
        : Promise.resolve({ data: [] as any[] }),
      variantIds.length > 0
        ? admin.from("product_variants").select("id, variant_name").in("id", variantIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const productMap = new Map<string, any>((prodRes.data ?? []).map((p: any) => [p.id, p]));
    const variantMap = new Map<string, any>((varRes.data ?? []).map((v: any) => [v.id, v]));

    const hydrated = rows.map((a: any) => ({
      ...a,
      product: a.product_id ? productMap.get(a.product_id) ?? null : null,
      variant: a.variant_id ? variantMap.get(a.variant_id) ?? null : null,
    }));

    return NextResponse.json({ schemaMissing: false, assets: hydrated });
  } catch (error: any) {
    console.error("[admin/digital/downloads] GET error:", error?.message);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch download assets" },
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
      productId,
      variantId = null,
      assetType,
      title,
      storageBucket = "digital-downloads",
      storagePath = null,
      fileName = null,
      fileSize = null,
      mimeType = null,
      externalUrl = null,
      instructions = null,
      featuredImage = null,
    } = body;

    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Asset title is required" }, { status: 400 });
    }
    if (assetType !== "file" && assetType !== "external_url") {
      return NextResponse.json({ error: "Invalid assetType" }, { status: 400 });
    }

    let safeUrl: string | null = null;
    if (assetType === "external_url") {
      safeUrl = validateHttpUrl(externalUrl);
      if (!safeUrl) {
        return NextResponse.json(
          { error: "External access link must start with https:// or http://" },
          { status: 400 },
        );
      }
    } else if (!storagePath) {
      return NextResponse.json({ error: "Uploaded file path is required" }, { status: 400 });
    }

    if (typeof featuredImage === "string" && featuredImage.trim()) {
      await admin
        .from("products")
        .update({
          featured_image: featuredImage.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId);
    }

    // Ensure digital_products config row exists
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
          category_type: "software_download",
          delivery_mode: assetType === "file" ? "file_download" : "external_link",
          auto_delivery_enabled: true,
          instructions: instructions || null,
        })
        .select("id")
        .single();
      if (dpErr) throw dpErr;
      dp = createdDp;
    } else if (instructions !== null && instructions !== undefined) {
      await admin
        .from("digital_products")
        .update({ instructions: instructions || null })
        .eq("id", dp.id);
    }

    const { data: asset, error: insErr } = await admin
      .from("digital_download_assets")
      .insert({
        digital_product_id: dp.id,
        product_id: productId,
        variant_id: variantId || null,
        asset_type: assetType,
        title: title.trim(),
        storage_bucket: assetType === "file" ? storageBucket : null,
        storage_path: assetType === "file" ? storagePath : null,
        file_name: assetType === "file" ? fileName : null,
        file_size: assetType === "file" ? fileSize : null,
        mime_type: assetType === "file" ? mimeType : null,
        external_url: safeUrl,
        version: 1,
        is_active: true,
      })
      .select()
      .single();

    if (insErr) throw insErr;

    return NextResponse.json({ success: true, asset });
  } catch (error: any) {
    console.error("[admin/digital/downloads] POST error:", error?.message);
    if (isSchemaMissingError(error)) {
      const payload = buildSchemaMissingPayload([
        "digital_products",
        "digital_download_assets",
      ]);
      return NextResponse.json({ error: payload.schemaMessage, ...payload }, { status: 500 });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to save download asset" },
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
    const { id, updates } = body;
    if (!id) {
      return NextResponse.json({ error: "Asset ID is required" }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await admin
      .from("digital_download_assets")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existing) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const patch: Record<string, any> = { updated_at: new Date().toISOString() };
    let bumpVersion = false;

    if (updates?.title !== undefined) patch.title = String(updates.title).trim();
    if (updates?.is_active !== undefined) patch.is_active = Boolean(updates.is_active);

    if (updates?.external_url !== undefined) {
      const safeUrl = validateHttpUrl(updates.external_url);
      if (!safeUrl) {
        return NextResponse.json(
          { error: "External link must be a valid https:// or http:// URL" },
          { status: 400 },
        );
      }
      patch.asset_type = "external_url";
      patch.external_url = safeUrl;
      patch.storage_bucket = null;
      patch.storage_path = null;
      bumpVersion = true;
    }

    if (updates?.storagePath !== undefined) {
      patch.asset_type = "file";
      patch.storage_bucket = updates.storageBucket || "digital-downloads";
      patch.storage_path = updates.storagePath;
      patch.file_name = updates.fileName || existing.file_name;
      patch.file_size = updates.fileSize ?? existing.file_size;
      patch.mime_type = updates.mimeType || existing.mime_type;
      patch.external_url = null;
      bumpVersion = true;
    }

    if (bumpVersion) {
      patch.version = Number(existing.version || 1) + 1;
    }

    const { data: updated, error: updErr } = await admin
      .from("digital_download_assets")
      .update(patch)
      .eq("id", id)
      .select()
      .single();

    if (updErr) throw updErr;

    return NextResponse.json({ success: true, asset: updated });
  } catch (error: any) {
    console.error("[admin/digital/downloads] PATCH error:", error?.message);
    if (isSchemaMissingError(error)) {
      const payload = buildSchemaMissingPayload(["digital_download_assets"]);
      return NextResponse.json({ error: payload.schemaMessage, ...payload }, { status: 500 });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to update asset" },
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
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Asset ID is required" }, { status: 400 });
    }

    // Preserve customer snapshots if asset was ever delivered
    const { data: pastDeliveries } = await admin
      .from("digital_deliveries")
      .select("id")
      .eq("download_asset_id", id)
      .limit(1);

    if (pastDeliveries && pastDeliveries.length > 0) {
      await admin
        .from("digital_download_assets")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("id", id);

      return NextResponse.json({
        success: true,
        deactivated: true,
        message: "Asset deactivated; existing customer order deliveries remain preserved.",
      });
    }

    const { error } = await admin.from("digital_download_assets").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true, deleted: true });
  } catch (error: any) {
    console.error("[admin/digital/downloads] DELETE error:", error?.message);
    return NextResponse.json(
      { error: error?.message || "Failed to remove asset" },
      { status: 500 },
    );
  }
}
