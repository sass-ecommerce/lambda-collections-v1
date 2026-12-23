import type { Category, CategoryAncestor } from '../models/category';
import type { Product, ProductImage } from '../models/product';
import { categorySummary } from './categories';

/** Imagen con la forma de la entidad ProductImage de Nest. */
export interface ProductImageResponse extends ProductImage {
  tenantId: string;
  productId: string;
  deletedAt: null;
}

/** Fila de GET /collections/{id}/products (la misma forma que GET /products de Nest). */
export interface CollectionProductItem {
  id: string;
  tenantId: string;
  categoryId: string;
  name: string;
  description: string | null;
  basePrice: number;
  isActive: boolean;
  category: CategoryAncestor | null;
  images: ProductImageResponse[];
}

const sortImages = (images: ProductImage[]): ProductImage[] =>
  [...images].sort(
    (a, b) =>
      Number(b.isPrimary) - Number(a.isPrimary) ||
      a.sortOrder - b.sortOrder ||
      a.createdAt.localeCompare(b.createdAt),
  );

export const toProductItem = (
  product: Product,
  categories: Map<string, Category>,
): CollectionProductItem => ({
  id: product.productId,
  tenantId: product.tenantId,
  categoryId: product.categoryId,
  name: product.name,
  description: product.description,
  basePrice: product.basePrice,
  isActive: product.isActive,
  category: categorySummary(categories, product.categoryId),
  images: sortImages(product.images).map((image) => ({
    ...image,
    tenantId: product.tenantId,
    productId: product.productId,
    deletedAt: null,
  })),
});
