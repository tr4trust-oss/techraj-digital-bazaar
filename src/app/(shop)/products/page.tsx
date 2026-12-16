import { ProductGrid } from "@/components/products/ProductGrid";
import { createAdminClient } from "@/lib/supabase/server";
import { CategoryFilter } from "@/components/products/CategoryFilter";
import { Search, ShieldCheck, Zap, Globe } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Digital Products",
  description:
    "Browse 100+ digital products at Techraj Digital Shop – PUBG UC, Freefire Diamonds, Netflix, Steam Gift Cards, game vouchers and more. Instant delivery in Nepal.",
  alternates: { canonical: "https://techrajshop.com/products" },
  openGraph: {
    title: "All Digital Products | Techraj Digital Shop",
    description:
      "Browse 100+ instant digital products – game top-ups, gift cards, streaming subscriptions and more at techrajshop.com.",
    url: "https://techrajshop.com/products",
  },
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const { category, search } = await searchParams;
  const supabase = createAdminClient();

  let productQuery = supabase
    .from("products")
    .select(`*, category:categories(name, slug), variants:product_variants(*)`)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (category) productQuery = productQuery.eq("category_id", category);
  if (search?.trim()) productQuery = productQuery.ilike("name", `%${search.trim()}%`);

  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    productQuery,
  ]);

  const searchTrimmed = search?.trim();

  return (
    <div className="min-h-screen bg-slate-50 winter-page-bg">
      <div className="bg-white border-b border-slate-200 winter-subpage-header">
        <div className="container mx-auto px-3 md:px-4 py-3 md:py-12">
          {searchTrimmed ? (
            <>
              <h1 className="text-xl md:text-4xl font-extrabold text-slate-900 mb-1 md:mb-2 winter-heading">
                Results for &ldquo;{searchTrimmed}&rdquo;
              </h1>
              <p className="text-slate-500 text-xs md:text-base winter-subtext">
                {products?.length ?? 0} product
                {(products?.length ?? 0) !== 1 ? "s" : ""} found
              </p>
            </>
          ) : (
            <>
              <h1 className="text-xl md:text-4xl font-extrabold text-slate-900 mb-1 md:mb-2 winter-heading">
                Digital Marketplace
              </h1>
              <p className="text-slate-500 text-xs md:text-base max-w-xl winter-subtext">
                Instant delivery for game cards and top-ups.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="container mx-auto px-2 md:px-4 py-2.5 md:py-6 desktop-container-wide">
        <div className="flex flex-col lg:flex-row gap-2.5 md:gap-6 lg:gap-6">
          <aside className="w-full lg:w-60 xl:w-64 shrink-0">
            <div className="lg:sticky lg:top-24">
              <CategoryFilter categories={categories || []} />

              <div className="hidden lg:block mt-6 bg-slate-900 rounded-2xl p-6 text-white">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-400" />
                  <h3 className="font-bold">Safe & Secure</h3>
                </div>
                <p className="text-xs text-slate-400">
                  100% official digital codes with instant automated delivery.
                </p>
              </div>
            </div>
          </aside>

          <main className="w-full lg:flex-1 lg:min-w-0">
            {/* FIXED: Passing the fetched products to the grid */}
            <ProductGrid initialProducts={products || []} showFilters={true} sidebarLayout={true} />
          </main>
        </div>
      </div>
    </div>
  );
}
