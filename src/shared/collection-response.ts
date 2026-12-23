import type { Collection } from '../models/collection';
import type { Product } from '../models/product';

/** Fotos de portada automáticas (si no hay portada manual), como Nest. */
export const PREVIEW_IMAGES_PER_COLLECTION = 4;

/** Forma de las colecciones en las respuestas de Nest. */
export interface CollectionResponse {
  id: string;
  tenantId: string;
  name: string;
  coverImageKey: string | null;
  coverImageUrl: string | null;
  previewImageUrls: string[];
  productsCount: number;
  createdAt: string;
  updatedAt: string | null;
}

/** Productos activos de la colección, del más reciente al más antiguo. */
export const activeProductsOf = (
  collection: Collection,
  productsById: Map<string, Product>,
): Product[] =>
  [...collection.products]
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    .flatMap(({ productId }) => {
      const product = productsById.get(productId);
      return product ? [product] : [];
    });

/**
 * Hasta 4 URLs de fotos de los productos de la colección, en el orden de la
 * consulta de Nest (resolvePreviewImages): portadas primero, luego sortOrder,
 * fecha de la imagen y fecha del producto.
 */
const previewImageUrls = (products: Product[]): string[] =>
  products
    .flatMap((product) => product.images.map((image) => ({ image, product })))
    .sort(
      (a, b) =>
        Number(b.image.isPrimary) - Number(a.image.isPrimary) ||
        a.image.sortOrder - b.image.sortOrder ||
        a.image.createdAt.localeCompare(b.image.createdAt) ||
        a.product.createdAt.localeCompare(b.product.createdAt),
    )
    .map(({ image }) => image.url)
    .filter(Boolean)
    .slice(0, PREVIEW_IMAGES_PER_COLLECTION);

/** Productos activos (no borrados) del tenant, por id. */
export const activeProductsById = (products: Product[]): Map<string, Product> =>
  new Map(products.filter((p) => !p.deletedAt).map((p) => [p.productId, p] as const));

export const toCollectionResponse = (
  collection: Collection,
  productsById: Map<string, Product>,
): CollectionResponse => {
  const products = activeProductsOf(collection, productsById);
  return {
    id: collection.collectionId,
    tenantId: collection.tenantId,
    name: collection.name,
    coverImageKey: collection.coverImageKey,
    coverImageUrl: collection.coverImageUrl,
    previewImageUrls: previewImageUrls(products),
    productsCount: products.length,
    createdAt: collection.createdAt,
    updatedAt: collection.updatedAt ?? null,
  };
};
