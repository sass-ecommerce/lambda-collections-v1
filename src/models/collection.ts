/** Tipos del dominio, sin lógica. El formato de almacenamiento vive en data/. */

/** Un producto dentro de la colección. */
export interface CollectionProduct {
  productId: string;
  /** ISO 8601: los productos de la colección se listan del más reciente al más antiguo. */
  addedAt: string;
}

/** Colección de una tienda. Fuente de verdad: ctv-tbl-collections-write-<env>. */
export interface Collection {
  tenantId: string;
  collectionId: string;
  name: string;
  coverImageKey: string | null;
  coverImageUrl: string | null;
  /** Sin repetidos. */
  products: CollectionProduct[];
  /** ISO 8601. */
  createdAt: string;
  /** Solo existe después de la primera modificación (como en Nest, null hasta entonces). */
  updatedAt?: string;
  /** Borrado lógico: solo existe en las colecciones borradas. */
  deletedAt?: string;
}

export const isDeleted = (collection: Collection): boolean => collection.deletedAt !== undefined;

/** Versión de la colección: la lectura pública guarda la más nueva. */
export const versionOf = (collection: Collection): string =>
  collection.updatedAt ?? collection.createdAt;
