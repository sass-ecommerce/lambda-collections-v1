import { requireTenantId } from '../../shared/authenticated-user';
import { changeCollection } from '../../shared/collection-changes';
import { getCollectionId, getJsonBody, HttpEvent } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';
import { productIdsSchema } from '../../shared/product-ids-schema';
import { parseBody } from '../../shared/validation';

/** DELETE /collections/{id}/products (body { productIds }): quita los que estaban; responde cuántos. */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const collectionId = getCollectionId(event);
    const { productIds } = parseBody(productIdsSchema, getJsonBody(event));
    const toRemove = new Set(productIds);

    let removed = 0;
    await changeCollection(tenantId, collectionId, (current, updatedAt) => {
      const remaining = current.products.filter((p) => !toRemove.has(p.productId));
      removed = current.products.length - remaining.length;
      return removed ? { ...current, products: remaining, updatedAt } : null;
    });

    return ok('Products removed from collection successfully', { removed });
  } catch (error) {
    return toHttpError(error, 'remove-collection-products');
  }
};
