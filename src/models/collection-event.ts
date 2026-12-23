/**
 * Eventos collection.* (source ctv.collections) que publica stream-collections
 * y consume event-rule-collections (lambda-users-products-v1). Cada uno es la
 * foto completa de la colección con su versión: el consumidor guarda la más
 * nueva, así no importa el orden en que lleguen. Reemplazan a
 * collection.products.added / collection.products.removed de Nest.
 */

export interface CollectionSnapshotDetail {
  collectionId: string;
  tenantId: string;
  name: string;
  coverImageKey: string | null;
  coverImageUrl: string | null;
  /** Del más reciente al más antiguo. */
  productIds: string[];
  createdAt: string;
  /** Versión: updatedAt, o createdAt si nunca se modificó. */
  updatedAt: string;
}

export interface CollectionDeletedDetail {
  collectionId: string;
  tenantId: string;
  deletedAt: string;
}

export type CollectionEvent =
  | { detailType: 'collection.created'; detail: CollectionSnapshotDetail }
  | { detailType: 'collection.updated'; detail: CollectionSnapshotDetail }
  | { detailType: 'collection.deleted'; detail: CollectionDeletedDetail };
