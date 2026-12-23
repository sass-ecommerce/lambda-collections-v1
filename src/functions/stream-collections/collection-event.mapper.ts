import type { DynamoDBRecord } from 'aws-lambda';
import { fromStreamImage } from '../../data/collections.table';
import { Collection, versionOf } from '../../models/collection';
import type { CollectionEvent } from '../../models/collection-event';

const snapshot = (
  detailType: 'collection.created' | 'collection.updated',
  collection: Collection,
): CollectionEvent => ({
  detailType,
  detail: {
    collectionId: collection.collectionId,
    tenantId: collection.tenantId,
    name: collection.name,
    coverImageKey: collection.coverImageKey,
    coverImageUrl: collection.coverImageUrl,
    productIds: [...collection.products]
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
      .map((p) => p.productId),
    createdAt: collection.createdAt,
    updatedAt: versionOf(collection),
  },
});

const deleted = (collection: Collection, deletedAt: string): CollectionEvent => ({
  detailType: 'collection.deleted',
  detail: { collectionId: collection.collectionId, tenantId: collection.tenantId, deletedAt },
});

/**
 * Traduce un cambio de una colección al evento de dominio:
 *   alta de una colección activa   → collection.created (foto completa)
 *   cambio de una activa           → collection.updated (foto completa)
 *   se marca deletedAt             → collection.deleted
 *   se elimina el ítem activo      → collection.deleted
 * null si no hay nada que publicar: altas de colecciones ya borradas (carga
 * inicial) o escrituras sin versión nueva.
 */
export const toCollectionEvent = (record: DynamoDBRecord): CollectionEvent | null => {
  const before = fromStreamImage(record.dynamodb?.OldImage);
  const after = fromStreamImage(record.dynamodb?.NewImage);

  switch (record.eventName) {
    case 'INSERT':
      return after && !after.deletedAt ? snapshot('collection.created', after) : null;

    case 'MODIFY': {
      if (!before || !after) return null;
      if (!before.deletedAt && after.deletedAt) return deleted(after, after.deletedAt);
      if (before.deletedAt && !after.deletedAt) return snapshot('collection.created', after);
      if (after.deletedAt || versionOf(before) === versionOf(after)) return null;
      return snapshot('collection.updated', after);
    }

    case 'REMOVE':
      // No se eliminan colecciones desde el código; si alguien lo hace a mano,
      // la lectura la quita (deletedAt = ahora).
      return before && !before.deletedAt ? deleted(before, new Date().toISOString()) : null;

    default:
      return null;
  }
};
