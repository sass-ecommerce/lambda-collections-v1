import type { EventBridgeEvent } from 'aws-lambda';
import { collectionsRepo } from '../../data/collections.repository';
import { isDeleted } from '../../models/collection';
import { changeCollection } from '../../shared/collection-changes';
import { CollectionNotFoundError } from '../../shared/errors';

/** Detalle de product.deleted que publica stream-products (lambda-products-v1). */
interface ProductDeletedDetail {
  tenantId: string;
  productId: string;
}

/**
 * product.deleted (regla ctv-rule-collections-product-deleted-<env>): saca el
 * producto de las colecciones del tenant que lo tienen, para que productsCount
 * y la tienda pública no lo cuenten. Es idempotente; si falla, lanza y
 * EventBridge reintenta la invocación.
 */
export const handler = async (
  event: EventBridgeEvent<'product.deleted', ProductDeletedDetail>,
): Promise<void> => {
  const { tenantId, productId } = event.detail;
  const collections = await collectionsRepo.listByTenant(tenantId);
  const containing = collections.filter(
    (collection) =>
      !isDeleted(collection) && collection.products.some((p) => p.productId === productId),
  );

  for (const { collectionId } of containing) {
    try {
      await changeCollection(tenantId, collectionId, (current, updatedAt) => {
        const remaining = current.products.filter((p) => p.productId !== productId);
        return remaining.length === current.products.length
          ? null
          : { ...current, products: remaining, updatedAt };
      });
    } catch (error) {
      // Se borró la colección mientras tanto: no queda nada que quitar.
      if (!(error instanceof CollectionNotFoundError)) throw error;
    }
  }

  console.log(
    JSON.stringify({
      message: 'product removed from collections',
      tenantId,
      productId,
      collections: containing.map((c) => c.collectionId),
    }),
  );
};
