import type { Product } from "@/types";

export function hasRequiredVariations(
  product: Pick<Product, "variations">
): boolean {
  return (
    Array.isArray(product.variations) &&
    product.variations.some(
      (group) => Array.isArray(group.options) && group.options.length > 0
    )
  );
}

export function getFeaturedProducts(products: Product[]): Product[] {
  return products.filter((p) => p.isFeatured);
}
