import { z } from 'zod';
import { positiveIntParam } from '../../shared/validation';

/** QueryCollectionProductsDto. */
export const listCollectionProductsSchema = z.strictObject({
  page: positiveIntParam('page').default(1),
  limit: positiveIntParam('limit').default(10),
});
