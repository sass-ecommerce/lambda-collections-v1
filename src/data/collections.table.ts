import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { Collection } from '../models/collection';

/**
 * Formato de ctv-tbl-collections-write-<env>. Clave: tenantId (partición) + sk.
 *
 *   sk = COLLECTION#<uuid>  la colección con sus productos ({ productId, addedAt })
 *                           en el mismo ítem (deletedAt solo si está borrada)
 *
 * Un solo ítem por colección: cada cambio es una escritura atómica y el stream
 * publica la foto completa. test/data/collections.table.test.ts fija el ítem.
 */
export const COLLECTION_SK_PREFIX = 'COLLECTION#';

export const collectionSk = (collectionId: string): string =>
  `${COLLECTION_SK_PREFIX}${collectionId}`;

export type CollectionItem = Collection & { sk: string; entity: 'COLLECTION' };

export const toCollectionItem = (collection: Collection): CollectionItem => ({
  ...collection,
  sk: collectionSk(collection.collectionId),
  entity: 'COLLECTION',
});

/** Ítem leído de la tabla → colección. null si no es una colección. */
export const fromCollectionItem = (raw: object | undefined): Collection | null => {
  const item = raw as Record<string, unknown> | undefined;
  if (!item || item.entity !== 'COLLECTION') return null;
  return {
    tenantId: item.tenantId as string,
    collectionId: item.collectionId as string,
    name: item.name as string,
    coverImageKey: (item.coverImageKey as string | null | undefined) ?? null,
    coverImageUrl: (item.coverImageUrl as string | null | undefined) ?? null,
    products: (item.products as Collection['products'] | undefined) ?? [],
    createdAt: item.createdAt as string,
    ...(item.updatedAt ? { updatedAt: item.updatedAt as string } : {}),
    ...(item.deletedAt ? { deletedAt: item.deletedAt as string } : {}),
  };
};

/** Imagen de un registro del stream (formato DynamoDB JSON) → colección. */
export const fromStreamImage = (image: unknown): Collection | null =>
  image ? fromCollectionItem(unmarshall(image as Record<string, AttributeValue>)) : null;
