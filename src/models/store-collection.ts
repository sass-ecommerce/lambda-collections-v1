/**
 * Colección como la ve un comprador en la tienda pública (/store). Es una lista
 * cerrada de campos: lo interno (tenantId, coverImageKey, versiones) no sale.
 */
interface StoreCollectionBase {
  collectionId: string;
  name: string;
  coverImageUrl: string | null;
  createdAt: string;
}

export interface StoreCollectionListItem extends StoreCollectionBase {
  productCount: number;
}

export interface StoreCollection extends StoreCollectionBase {
  /** Último agregado primero. */
  productIds: string[];
}

export interface StoreCollectionPage {
  items: StoreCollectionListItem[];
  lastId: string | null;
}
