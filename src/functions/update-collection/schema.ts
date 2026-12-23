import { z } from 'zod';
import { nameField } from '../../shared/collection-schema';

/**
 * UpdateCollectionDto: nombre opcional; coverImageKey opcional y nullable
 * (null quita la portada, sin el campo no se toca).
 */
export const updateCollectionSchema = z.strictObject({
  name: nameField.optional(),
  coverImageKey: z
    .string({ error: 'coverImageKey must be a string' })
    .max(500, { error: 'coverImageKey must be shorter than or equal to 500 characters' })
    .nullable()
    .optional(),
});
