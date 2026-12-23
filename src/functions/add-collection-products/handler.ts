import { productsReader } from '../../data/products.reader';
import { requireTenantId } from '../../shared/authenticated-user';
import { changeCollection } from '../../shared/collection-changes';
import { activeProductsById } from '../../shared/collection-response';
import { CollectionInvalidProductsError } from '../../shared/errors';
import { getCollectionId, getJsonBody, HttpEvent } from '../../shared/http-event';
import { created, HttpResult, toHttpError } from '../../shared/http-response';
import { productIdsSchema } from '../../shared/product-ids-schema';
import { requireCollection } from '../../shared/require-collection';
import { parseBody } from '../../shared/validation';

/**
 * POST /collections/{id}/products (body { productIds }): agrega los que no
 * estaban. Primero comprueba la colección (60) y después que todos sean
 * productos no borrados de la tienda; si alguno no lo es responde 422 código
 * 62 con esas ids y no agrega ninguno, como Nest.
 */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const collectionId = getCollectionId(event);
    const { productIds } = parseBody(productIdsSchema, getJsonBody(event));
    const uniqueIds = [...new Set(productIds)];

    await requireCollection(tenantId, collectionId);
    const products = activeProductsById(await productsReader.listByTenant(tenantId));
    const invalid = uniqueIds.filter((id) => !products.has(id));
    if (invalid.length) {
      throw new CollectionInvalidProductsError(invalid);
    }

    let added = 0;
    await changeCollection(tenantId, collectionId, (current, updatedAt) => {
      const present = new Set(current.products.map((p) => p.productId));
      const toAdd = uniqueIds.filter((id) => !present.has(id));
      added = toAdd.length;
      if (!toAdd.length) return null;
      return {
        ...current,
        products: [
          ...current.products,
          ...toAdd.map((productId) => ({ productId, addedAt: updatedAt })),
        ],
        updatedAt,
      };
    });

    return created('Products added to collection successfully', { added });
  } catch (error) {
    return toHttpError(error, 'add-collection-products');
  }
};
