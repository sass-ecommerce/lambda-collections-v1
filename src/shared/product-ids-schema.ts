import { z } from 'zod';
import { uuidList } from './validation';

/** AddProductsToCollectionDto / RemoveProductsFromCollectionDto. */
export const productIdsSchema = z.strictObject({ productIds: uuidList('productIds') });
