import { storeCollectionsReader } from '../../data/store-collections.reader';
import { CollectionNotFoundError } from '../../shared/errors';
import { HttpEvent, UUID_PATTERN } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';
import { getStoreTenantId } from '../../shared/store-request';

/** GET /store/collections/{id} (pública): la colección con los ids de sus productos. */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = getStoreTenantId(event);
    const id = event.pathParameters?.id ?? '';

    // Un id mal escrito es una página que no existe: 404, no 400.
    const collection = UUID_PATTERN.test(id)
      ? await storeCollectionsReader.findById(tenantId, id)
      : null;
    if (!collection) {
      throw new CollectionNotFoundError(id);
    }
    return ok('Collection retrieved successfully', collection);
  } catch (error) {
    return toHttpError(error, 'get-store-collection');
  }
};
