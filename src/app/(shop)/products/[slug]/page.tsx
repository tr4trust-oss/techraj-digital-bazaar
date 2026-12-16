import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { Breadcrumb } from "@/components/layout/Breadcrumb";
import { PurchaseSection } from "@/components/products/PurchaseSection";
import { ProductMedia } from "@/components/products/ProductMedia";
import { RelatedProductsSection } from "@/components/products/RelatedProductsSection";

export const revalidate = 60;

export async function generateStaticParams() {
  const supabase = createAdminClient();
  const { data: products } = await supabase
    .from("products")
    .select("slug")
    .eq("is_active", true);
  return (products ?? []).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createAdminClient();
  const { data: product } = await supabase
    .from("products")
    .select("name, description, featured_image, slug")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();
  if (!product) return { title: "Product Not Found" };

  const description =
    product.description?.substring(0, 155) ??
    `Buy ${product.name} in Nepal with instant delivery at Techraj Digital Shop.`;

  return {
    title: product.name,
    description,
    alternates: { canonical: `https://techrajshop.com/products/${slug}` },
    openGraph: {
      title: `${product.name} | Techraj Digital Shop`,
      description,
      url: `https://techrajshop.com/products/${slug}`,
      images: product.featured_image
        ? [{ url: product.featured_image, alt: product.name }]
        : [
            {
              url: "/og-image.png",
              width: 1200,
              height: 630,
              alt: `${product.name} – Techraj Digital Shop`,
            },
          ],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createAdminClient();

  // Fetch product with category and variants
  const { data: product, error } = await supabase
    .from("products")
    .select(`*, category:categories(id, name, slug), variants:product_variants(*)`)
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (error || !product) notFound();

  // Fetch PPOM data (if enabled) + related products — all in parallel
  let optionGroups: any[] = [];
  let combinations: any[] = [];
  let relatedProducts: any[] = [];

  const relatedQuery = product.category?.id
    ? supabase
        .from("products")
        .select("*, category:categories(name, slug), variants:product_variants(*)")
        .eq("category_id", product.category.id)
        .eq("is_active", true)
        .neq("id", product.id)
        .order("created_at", { ascending: false })
        .limit(4)
    : null;

  if (product.ppom_enabled) {
    const [{ data: pogData }, { data: comboData }, relatedResult] =
      await Promise.all([
        supabase
          .from("product_option_groups")
          .select(`*, option_group:option_groups(*, options:options(*))`)
          .eq("product_id", product.id)
          .order("sort_order"),
        supabase
          .from("option_combinations")
          .select("*")
          .eq("product_id", product.id)
          .eq("is_active", true),
        relatedQuery ?? Promise.resolve({ data: [] }),
      ]);

    optionGroups = (pogData || []).map((pog: any) => ({
      ...pog,
      option_group: pog.option_group
        ? {
            ...pog.option_group,
            options: pog.option_group.options
              ?.filter((o: any) => o.is_active)
              .sort((a: any, b: any) => a.sort_order - b.sort_order),
          }
        : null,
    }));

    combinations = comboData || [];
    relatedProducts = (relatedResult as any).data || [];
  } else if (relatedQuery) {
    const { data } = await relatedQuery;
    relatedProducts = data || [];
  }

  const [{ data: digitalConfig }, { data: availableDigitalKeys }] = await Promise.all([
    supabase
      .from("digital_products")
      .select("id, category_type, delivery_mode, auto_delivery_enabled")
      .eq("product_id", product.id)
      .maybeSingle(),
    supabase
      .from("digital_keys")
      .select("id, variant_id")
      .eq("product_id", product.id)
      .eq("status", "available"),
  ]);

  const usesDigitalKeys =
    digitalConfig &&
    (digitalConfig.delivery_mode === "key_inventory" ||
      digitalConfig.delivery_mode === "hybrid");

  const sortedVariants = (product.variants || [])
    .map((v: any) => {
      if (usesDigitalKeys) {
        const count = (availableDigitalKeys ?? []).filter(
          (k: any) => k.variant_id === v.id || k.variant_id === null,
        ).length;
        return { ...v, availableKeysCount: count };
      }
      return v;
    })
    .sort((a: any, b: any) => a.price - b.price);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || product.name,
    image: product.featured_image,
    url: `https://techrajshop.com/products/${product.slug}`,
    brand: {
      "@type": "Brand",
      name: "Techraj Digital Shop",
    },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "NPR",
      lowPrice: sortedVariants[0]?.price,
      offerCount: sortedVariants.length,
      availability: "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: "Techraj Digital Shop",
        url: "https://techrajshop.com",
      },
    },
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] winter-page-bg">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          // JSON.stringify does not escape </script>, so a DB value containing it would
          // break out of the script tag and inject arbitrary JS. Unicode-escape the three
          // characters that can form an HTML tag boundary to make the output safe.
          __html: JSON.stringify(productJsonLd)
            .replace(/</g, "\\u003c")
            .replace(/>/g, "\\u003e")
            .replace(/\//g, "\\u002f"),
        }}
      />
      <div className="max-w-7xl mx-auto p-4 lg:p-8">
        <div className="mb-8">
          <Breadcrumb category={product.category} product={product} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <ProductMedia key={product.id} src={product.featured_image} alt={product.name} />

            <section className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-xl font-bold mb-4 text-slate-900 flex items-center gap-2">
                <span className="w-1.5 h-6 bg-indigo-600 rounded-full"></span>
                Product Details
              </h2>
              <div className="text-slate-600 leading-relaxed whitespace-pre-line text-sm md:text-base">
                {product.description || "No description available."}
              </div>
            </section>
          </div>

          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <PurchaseSection
              product={product}
              variants={sortedVariants}
              optionGroups={optionGroups}
              combinations={combinations}
            />

            {/* Payment Gateways */}
            <div className="p-6 border border-slate-200 rounded-2xl bg-white shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4 text-center">
                Accepted Payment Methods
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  { name: "Esewa", color: "bg-[#60bb46]" },
                  { name: "Khalti", color: "bg-[#5c2d91]" },
                  { name: "IME Pay", color: "bg-[#ed1c24]" },
                ].map((pay) => (
                  <span
                    key={pay.name}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-[11px] font-bold text-slate-700"
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${pay.color}`}
                    ></span>
                    {pay.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-slate-200">
            <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-indigo-600 rounded-full"></span>
              More from this category
            </h2>
            <RelatedProductsSection products={relatedProducts} />
          </section>
        )}
      </div>
    </div>
  );
}
