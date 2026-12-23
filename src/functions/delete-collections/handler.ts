import {
  CollectionConflictError,
  collectionsRepo,
  MAX_TRANSACTION_ITEMS,
} from '../../data/collections.repository';
import { Collection, isDeleted } from '../../models/collection';
import { requireTenantId } from '../../shared/authenticated-user';
import { CollectionsNotFoundError } from '../../shared/errors';
import { getJsonBody, HttpEvent } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';
import { parseBody } from '../../shared/validation';
import { deleteCollectionsSchema } from './schema';

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

/**
 * DELETE /collections (body { ids }): borrado lógico de varias. Si alguna no
 * existe o ya está borrada responde 404 código 63 con esas ids y no borra
 * ninguna, como Nest. Hasta 100 se borran en una transacción.
 */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const { ids } = parseBody(deleteCollectionsSchema, getJsonBody(event));
    const uniqueIds = [...new Set(ids)];

    const found = await Promise.all(uniqueIds.map((id) => collectionsRepo.findById(tenantId, id)));
    const active = found.filter((c): c is Collection => c !== null && !isDeleted(c));
    const activeIds = new Set(active.map((c) => c.collectionId));
    const missing = uniqueIds.filter((id) => !activeIds.has(id));
    if (missing.length) {
      throw new CollectionsNotFoundError(missing);
    }

    const deletedAt = new Date().toISOString();
    try {
      for (const batch of chunks(active, MAX_TRANSACTION_ITEMS)) {
        await collectionsRepo.softDeleteMany(batch, deletedAt);
      }
    } catch (error) {
      if (error instanceof CollectionConflictError) {
        throw new CollectionsNotFoundError(error.collectionIds);
      }
      throw error;
    }

    return ok('Collections deleted successfully', { deleted: uniqueIds.length });
  } catch (error) {
    return toHttpError(error, 'delete-collections');
  }
};
