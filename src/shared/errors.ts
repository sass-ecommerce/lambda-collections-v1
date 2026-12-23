import { ApiError } from './api-error';

// Códigos 60, 62 y 63: los mismos que
// backend-chapa-tu-venta/src/collections/exceptions/collection.exceptions.ts.

export class CollectionNotFoundError extends ApiError {
  constructor(id: string) {
    super(60, `Collection '${id}' not found`, null, 404);
  }
}

export class CollectionInvalidProductsError extends ApiError {
  constructor(invalidProductIds: string[]) {
    super(62, 'One or more products do not exist in this tenant', invalidProductIds, 422);
  }
}

export class CollectionsNotFoundError extends ApiError {
  constructor(missingIds: string[]) {
    super(63, 'One or more collections were not found', missingIds, 404);
  }
}

/** Nuevo (no existe en Nest): un usuario sin tienda no tiene colecciones. */
export class TenantRequiredError extends ApiError {
  constructor() {
    super(64, 'You need to create a store before managing collections', null, 403);
  }
}

/**
 * Nuevo: Nest aceptaba cualquier key como portada. Ahora debe ser un archivo
 * subido para esta colección (<tenantId>/collections/<collectionId>/...).
 */
export class InvalidCoverImageKeyError extends ApiError {
  constructor(key: string) {
    super(65, `Cover image key '${key}' does not belong to this collection`, null, 400);
  }
}

/** Equivale al UnauthorizedException del CognitoJwtGuard de Nest. */
export class UnauthorizedError extends ApiError {
  constructor() {
    super(401, 'Invalid or expired token', null, 401);
  }
}

/** Equivale a la respuesta del ValidationPipe de Nest. */
export class ValidationError extends ApiError {
  constructor(messages: string[]) {
    super(400, 'Validation failed', messages, 400);
  }
}

/** Equivale al error de ParseUUIDPipe de Nest. */
export class InvalidUuidError extends ApiError {
  constructor() {
    super(400, 'Validation failed (uuid is expected)', null, 400);
  }
}

export class InvalidJsonBodyError extends ApiError {
  constructor() {
    super(400, 'Invalid JSON body', null, 400);
  }
}
