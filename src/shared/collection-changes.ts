import { CollectionConflictError, collectionsRepo } from '../data/collections.repository';
import type { Collection } from '../models/collection';
import { nextVersion } from './clock';
import { requireCollection } from './require-collection';

/** Intentos ante una edición en paralelo de la misma colección. */
const MAX_ATTEMPTS = 3;

/**
 * Lee la colección activa, aplica `change` y la guarda solo si nadie la cambió
 * entretanto; si la cambiaron, vuelve a leer y reintenta. `change` devuelve
 * null si no hay nada que guardar. Devuelve la colección como quedó.
 * Lanza CollectionNotFoundError (60) si no existe o está borrada.
 */
export const changeCollection = async (
  tenantId: string,
  collectionId: string,
  change: (current: Collection, updatedAt: string) => Collection | null,
): Promise<Collection> => {
  for (let attempt = 1; ; attempt++) {
    const current = await requireCollection(tenantId, collectionId);

    const next = change(current, nextVersion(current.updatedAt ?? current.createdAt));
    if (!next) return current;

    try {
      await collectionsRepo.replace(current, next);
      return next;
    } catch (error) {
      if (!(error instanceof CollectionConflictError) || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
};
