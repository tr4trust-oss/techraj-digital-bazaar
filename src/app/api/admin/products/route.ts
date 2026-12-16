import { requireAdmin } from "@/lib/adminAuth";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

const ALLOWED_PRODUCT_FIELDS = new Set<string>([
  "name", "slug", "description", "category_id", "featured_image",
  "gallery_images", "is_featured", "is_active", "has_variants",
  "requires_manual_delivery", "delivery_instructions",
  "ppom_enabled", "min_price", "max_price",
]);

// GET ?slug=...&excludeId=... — slug uniqueness check
export async function GET(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;

    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");
    const excludeId = searchParams.get("excludeId") || "";

    if (!slug)
      return NextResponse.json({ error: "Missing slug" }, { status: 400 });

    const { admin } = ctx;
    let query = admin.from("products").select("id").eq("slug", slug);
    if (excludeId) query = query.neq("id", excludeId);
    const { data } = await query;

    return NextResponse.json({ exists: (data?.length ?? 0) > 0 });
  } catch (error: any) {
    console.error("[admin/products] GET error:", error.message);
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;

    const rawBody = await request.json();

    // Allowlist — prevents mass-assignment of internal columns (id, created_at, etc.)
    const body: Record<string, unknown> = {};
    for (const key of Object.keys(rawBody)) {
      if (ALLOWED_PRODUCT_FIELDS.has(key)) body[key] = rawBody[key];
    }

    if (!body.name || !body.slug) {
      return NextResponse.json({ error: "name and slug are required" }, { status: 400 });
    }

    const { admin } = ctx;
    const { data, error } = await admin
      .from("products")
      .insert([body])
      .select()
      .single();

    if (error) throw error;
    revalidatePath("/");
    revalidatePath("/products");
    if (data?.slug) revalidatePath(`/products/${data.slug}`);
    return NextResponse.json({ product: data });
  } catch (error: any) {
    console.error("[admin/products] POST error:", error.message);
    if (error.code === "23505")
      return NextResponse.json({ error: "A product with this slug already exists." }, { status: 409 });
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;

    const { id, ...rawUpdates } = await request.json();
    if (!id)
      return NextResponse.json({ error: "Missing product id" }, { status: 400 });

    const updates: Record<string, unknown> = {};
    for (const key of Object.keys(rawUpdates)) {
      if (ALLOWED_PRODUCT_FIELDS.has(key)) updates[key] = rawUpdates[key];
    }
    if (Object.keys(updates).length === 0)
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });

    const { admin } = ctx;
    const { data, error } = await admin
      .from("products")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    revalidatePath("/");
    revalidatePath("/products");
    if (data?.slug) revalidatePath(`/products/${data.slug}`);
    return NextResponse.json({ product: data });
  } catch (error: any) {
    console.error("[admin/products] PATCH error:", error.message);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isIgnorableSchemaError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

async function runRequiredStep(
  label: string,
  op: PromiseLike<{ data?: any; error: any }>,
) {
  const { error } = await op;
  if (error) {
    throw new Error(`${label}: ${error.message || "database error"}`);
  }
}

async function runOptionalStep(
  label: string,
  op: PromiseLike<{ data?: any; error: any }>,
) {
  const { error } = await op;
  if (error && !isIgnorableSchemaError(error)) {
    throw new Error(`${label}: ${error.message || "database error"}`);
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid or missing product id" }, { status: 400 });
    }

    const { admin } = ctx;

    // 1. Verify product exists & capture slug for path revalidation
    const { data: product, error: fetchError } = await admin
      .from("products")
      .select("id, slug, name")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Fetch product: ${fetchError.message}`);
    }
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // 2. Collect variant IDs & option combination IDs tied to this product
    const { data: variants, error: variantsFetchError } = await admin
      .from("product_variants")
      .select("id")
      .eq("product_id", id);

    if (variantsFetchError && !isIgnorableSchemaError(variantsFetchError)) {
      throw new Error(`Fetch variants: ${variantsFetchError.message}`);
    }
    const variantIds = (variants || []).map((v: any) => v.id).filter(Boolean);

    const { data: combinations, error: combosFetchError } = await admin
      .from("option_combinations")
      .select("id")
      .eq("product_id", id);

    if (combosFetchError && !isIgnorableSchemaError(combosFetchError)) {
      throw new Error(`Fetch option combinations: ${combosFetchError.message}`);
    }
    const combinationIds = (combinations || []).map((c: any) => c.id).filter(Boolean);

    // 3. Detach order_items & delete PPOM option combinations / group links
    if (combinationIds.length > 0) {
      await runOptionalStep(
        "Detach order item combinations",
        admin
          .from("order_items")
          .update({ combination_id: null })
          .in("combination_id", combinationIds),
      );
    }

    await runOptionalStep(
      "Delete option combinations",
      admin.from("option_combinations").delete().eq("product_id", id),
    );

    await runOptionalStep(
      "Delete product option groups",
      admin.from("product_option_groups").delete().eq("product_id", id),
    );

    // 4. Clean up digital delivery records (cascade if tables exist)
    await runOptionalStep(
      "Delete digital deliveries",
      admin.from("digital_deliveries").delete().eq("product_id", id),
    );
    await runOptionalStep(
      "Delete digital download assets",
      admin.from("digital_download_assets").delete().eq("product_id", id),
    );
    await runOptionalStep(
      "Delete digital keys",
      admin.from("digital_keys").delete().eq("product_id", id),
    );
    await runOptionalStep(
      "Delete digital products",
      admin.from("digital_products").delete().eq("product_id", id),
    );

    // 5. Detach order_items & remove variant codes, then remove product variants
    if (variantIds.length > 0) {
      await runRequiredStep(
        "Detach order items from product variants",
        admin
          .from("order_items")
          .update({ variant_id: null })
          .in("variant_id", variantIds),
      );

      await runOptionalStep(
        "Delete variant product codes",
        admin.from("product_codes").delete().in("variant_id", variantIds),
      );

      await runOptionalStep(
        "Detach digital deliveries from variants",
        admin
          .from("digital_deliveries")
          .update({ variant_id: null })
          .in("variant_id", variantIds),
      );
      await runOptionalStep(
        "Detach digital keys from variants",
        admin
          .from("digital_keys")
          .update({ variant_id: null })
          .in("variant_id", variantIds),
      );
      await runOptionalStep(
        "Detach digital download assets from variants",
        admin
          .from("digital_download_assets")
          .update({ variant_id: null })
          .in("variant_id", variantIds),
      );
    }

    await runRequiredStep(
      "Delete product variants",
      admin.from("product_variants").delete().eq("product_id", id),
    );

    // 6. Delete the product row itself
    await runRequiredStep(
      "Delete product",
      admin.from("products").delete().eq("id", id),
    );

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath("/admin/products");
    if (product.slug) revalidatePath(`/products/${product.slug}`);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[admin/products] DELETE error:", error?.message || error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete product" },
      { status: 500 },
    );
  }
}
