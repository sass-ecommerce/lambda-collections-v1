import { productsReader } from '../../data/products.reader';
import { requireTenantId } from '../../shared/authenticated-user';
import { activeProductsById, toCollectionResponse } from '../../shared/collection-response';
import { getCollectionId, HttpEvent } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';
import { requireCollection } from '../../shared/require-collection';

/** GET /collections/{id}: la colección con conteo y fotos de portada. */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const collectionId = getCollectionId(event);

    const collection = await requireCollection(tenantId, collectionId);

    const products = activeProductsById(await productsReader.listByTenant(tenantId));
    return ok('Collection retrieved successfully', toCollectionResponse(collection, products));
  } catch (error) {
    return toHttpError(error, 'get-collection');
  }
};
