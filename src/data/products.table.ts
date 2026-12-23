import type { Product } from '../models/product';

/**
 * COPIA de solo lectura del formato de ctv-tbl-products-write-<env>. La tabla
 * es de lambda-products-v1 (src/data/products.table.ts): si cambia allá, se
 * replica aquí. Clave: tenantId (partición) + sk.
 *   sk = PRODUCT#<uuid>  el producto con sus imágenes (deletedAt solo si está borrado)
 */
export const PRODUCT_SK_PREFIX = 'PRODUCT#';

/** Ítem leído de la tabla → producto (solo los campos que usa este repo). */
export const fromProductItem = (raw: object | undefined): Product | null => {
  const item = raw as Record<string, unknown> | undefined;
  if (!item || item.entity !== 'PRODUCT') return null;
  return {
    tenantId: item.tenantId as string,
    productId: item.productId as string,
    categoryId: item.categoryId as string,
    name: item.name as string,
    description: (item.description as string | null | undefined) ?? null,
    basePrice: Number(item.basePrice),
    isActive: item.isActive !== false,
    images: (item.images as Product['images'] | undefined) ?? [],
    createdAt: item.createdAt as string,
    ...(item.deletedAt ? { deletedAt: item.deletedAt as string } : {}),
  };
};
