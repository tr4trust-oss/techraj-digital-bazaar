import { Product } from "@/types/product";
import { ProductCard } from "./ProductCard";
import Link from "next/link";

interface RelatedProductsProps {
  products: Product[];
}

export function RelatedProducts({ products }: RelatedProductsProps) {
  return (
    <div>
      <div className="grid grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-2 md:gap-6 lg:gap-3.5 desktop-grid-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <div className="text-center mt-8">
        <Link
          href="/products"
          className="inline-flex items-center gap-2 text-indigo-600 font-semibold hover:text-indigo-700"
        >
          View All Products
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </Link>
      </div>
    </div>
  );
}
