import { z } from 'zod';
import { nameField } from '../../shared/collection-schema';

/** CreateCollectionDto. */
export const createCollectionSchema = z.strictObject({ name: nameField });
