"use client";

import { Product } from "@/types/product";
import { ProductCard } from "./ProductCard";

interface ProductGridProps {
  initialProducts: any[];
  featured?: boolean;
  showFilters?: boolean;
  sidebarLayout?: boolean;
}

export function ProductGrid({
  initialProducts,
  featured = false,
  showFilters = true,
  sidebarLayout = false,
}: ProductGridProps) {
  const desktopGridClasses = sidebarLayout
    ? "lg:grid-cols-4 lg:gap-4 desktop-grid-sidebar"
    : "lg:grid-cols-5 lg:gap-3.5 desktop-grid-6";

  return (
    <div
      className={`stagger-grid grid grid-cols-3 md:grid-cols-3 gap-1.5 sm:gap-2 md:gap-6 ${desktopGridClasses}`}
    >
      {initialProducts.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
