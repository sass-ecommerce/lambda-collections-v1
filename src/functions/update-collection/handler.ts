import { productsReader } from '../../data/products.reader';
import { requireTenantId } from '../../shared/authenticated-user';
import { changeCollection } from '../../shared/collection-changes';
import { activeProductsById, toCollectionResponse } from '../../shared/collection-response';
import { InvalidCoverImageKeyError } from '../../shared/errors';
import { getCollectionId, getJsonBody, HttpEvent } from '../../shared/http-event';
import { HttpResult, ok, toHttpError } from '../../shared/http-response';
import { parseBody } from '../../shared/validation';
import { buildViewUrl } from '../../shared/view-url';
import { updateCollectionSchema } from './schema';

/** Carpeta de portadas (StorageFolder 'collections' de lambda-storage-v1). */
const coverFolder = (tenantId: string, collectionId: string): string =>
  `${tenantId}/collections/${collectionId}/`;

/**
 * PATCH /collections/{id}: nombre y/o portada. La key de la portada debe ser
 * un archivo subido para esta colección; coverImageUrl = CloudFront + key.
 */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const collectionId = getCollectionId(event);
    const input = parseBody(updateCollectionSchema, getJsonBody(event));

    const coverImageKey = input.coverImageKey;
    if (coverImageKey && !coverImageKey.startsWith(coverFolder(tenantId, collectionId))) {
      throw new InvalidCoverImageKeyError(coverImageKey);
    }

    const updated = await changeCollection(tenantId, collectionId, (current, updatedAt) => ({
      ...current,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(coverImageKey !== undefined
        ? {
            coverImageKey,
            coverImageUrl: coverImageKey ? buildViewUrl(coverImageKey) : null,
          }
        : {}),
      updatedAt,
    }));

    const products = activeProductsById(await productsReader.listByTenant(tenantId));
    return ok('Collection updated successfully', toCollectionResponse(updated, products));
  } catch (error) {
    return toHttpError(error, 'update-collection');
  }
};
