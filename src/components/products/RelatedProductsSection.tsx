"use client";

import dynamic from "next/dynamic";
import { Product } from "@/types/product";

const RelatedProducts = dynamic(
  () =>
    import("@/components/products/RelatedProducts").then(
      (m) => ({ default: m.RelatedProducts }),
    ),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2 md:gap-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-slate-100 rounded-lg md:rounded-2xl aspect-[16/10] md:aspect-square animate-pulse" />
        ))}
      </div>
    ),
  },
);

export function RelatedProductsSection({ products }: { products: Product[] }) {
  return <RelatedProducts products={products} />;
}
