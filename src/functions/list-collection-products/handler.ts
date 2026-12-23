import { categoriesReader } from '../../data/categories.reader';
import { productsReader } from '../../data/products.reader';
import { requireTenantId } from '../../shared/authenticated-user';
import { activeById } from '../../shared/categories';
import { activeProductsById, activeProductsOf } from '../../shared/collection-response';
import { getCollectionId, getQuery, HttpEvent } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';
import { toProductItem } from '../../shared/product-response';
import { requireCollection } from '../../shared/require-collection';
import { parseQuery } from '../../shared/validation';
import { listCollectionProductsSchema } from './schema';

/**
 * GET /collections/{id}/products: productos activos de la colección, del
 * último agregado al primero, paginados con page/limit y total como Nest.
 */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const collectionId = getCollectionId(event);
    const { page, limit } = parseQuery(listCollectionProductsSchema, getQuery(event));

    const collection = await requireCollection(tenantId, collectionId);

    const [products, categories] = await Promise.all([
      productsReader.listByTenant(tenantId),
      categoriesReader.listByTenant(tenantId),
    ]);
    const inCollection = activeProductsOf(collection, activeProductsById(products));
    const byId = activeById(categories);
    const start = (page - 1) * limit;
    const total = inCollection.length;

    return ok('Collection products retrieved successfully', {
      products: inCollection.slice(start, start + limit).map((p) => toProductItem(p, byId)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return toHttpError(error, 'list-collection-products');
  }
};
