import { requiredText } from './validation';

/** name: @IsString() @IsNotEmpty() @MaxLength(255). */
export const nameField = requiredText('name').max(255, {
  error: 'name must be shorter than or equal to 255 characters',
});
