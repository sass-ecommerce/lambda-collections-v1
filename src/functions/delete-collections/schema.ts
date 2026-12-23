import { z } from 'zod';
import { uuidList } from '../../shared/validation';

/** DeleteCollectionsDto. */
export const deleteCollectionsSchema = z.strictObject({ ids: uuidList('ids') });
