import { collectionsRepo } from '../data/collections.repository';
import { Collection, isDeleted } from '../models/collection';
import { CollectionNotFoundError } from './errors';

/** La colección activa del tenant; si no existe o está borrada, 404 código 60. */
export const requireCollection = async (
  tenantId: string,
  collectionId: string,
): Promise<Collection> => {
  const collection = await collectionsRepo.findById(tenantId, collectionId);
  if (!collection || isDeleted(collection)) {
    throw new CollectionNotFoundError(collectionId);
  }
  return collection;
};
