import { collectionsRepo } from '../../data/collections.repository';
import { productsReader } from '../../data/products.reader';
import { isDeleted } from '../../models/collection';
import { requireTenantId } from '../../shared/authenticated-user';
import { activeProductsById, toCollectionResponse } from '../../shared/collection-response';
import { HttpEvent } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';

/** GET /collections: las colecciones del tenant, más nuevas primero, con conteo y fotos de portada. */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const [collections, products] = await Promise.all([
      collectionsRepo.listByTenant(tenantId),
      productsReader.listByTenant(tenantId),
    ]);

    const productsById = activeProductsById(products);
    const data = collections
      .filter((collection) => !isDeleted(collection))
      .sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt) || a.collectionId.localeCompare(b.collectionId),
      )
      .map((collection) => toCollectionResponse(collection, productsById));

    return ok('Collections retrieved successfully', data);
  } catch (error) {
    return toHttpError(error, 'list-collections');
  }
};
