import { randomUUID } from 'node:crypto';
import { collectionsRepo } from '../../data/collections.repository';
import type { Collection } from '../../models/collection';
import { requireTenantId } from '../../shared/authenticated-user';
import { toCollectionResponse } from '../../shared/collection-response';
import { getJsonBody, HttpEvent } from '../../shared/http-event';
import { created, HttpResult, toHttpError } from '../../shared/http-response';
import { parseBody } from '../../shared/validation';
import { createCollectionSchema } from './schema';

/** POST /collections: colección vacía y sin portada; responde 201 con la colección. */
export const handler = async (event: HttpEvent): Promise<HttpResult> => {
  try {
    const tenantId = await requireTenantId(event);
    const input = parseBody(createCollectionSchema, getJsonBody(event));

    const collection: Collection = {
      tenantId,
      collectionId: randomUUID(),
      name: input.name,
      coverImageKey: null,
      coverImageUrl: null,
      products: [],
      createdAt: new Date().toISOString(),
    };
    await collectionsRepo.create(collection);

    return created('Collection created successfully', toCollectionResponse(collection, new Map()));
  } catch (error) {
    return toHttpError(error, 'create-collection');
  }
};
