import type { APIGatewayProxyEvent, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { Category } from '../../src/models/category';
import type { Collection } from '../../src/models/collection';
import type { Product, ProductImage } from '../../src/models/product';

export const TENANT = 'tenant-1';
export const ID = '3f1e2d4c-5b6a-4789-8abc-def012345678';
export const OTHER_ID = '7a2b3c4d-1e2f-4a5b-9c8d-0e1f2a3b4c5d';
export const P1 = '00000000-0000-4000-8000-000000000001';
export const P2 = '00000000-0000-4000-8000-000000000002';
export const P3 = '00000000-0000-4000-8000-000000000003';
export const CATEGORY_ID = '0b1c2d3e-4f50-4617-8293-a4b5c6d7e8f9';

/** Módulos de data/ para jest.mock: repositorio y lectores sin AWS. */
export const repositoryModule = () => ({
  ...jest.requireActual('../../src/data/collections.repository'),
  collectionsRepo: {
    listByTenant: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    replace: jest.fn(),
    softDeleteMany: jest.fn(),
  },
});

export const productsModule = () => ({ productsReader: { listByTenant: jest.fn() } });
export const categoriesModule = () => ({ categoriesReader: { listByTenant: jest.fn() } });

export const collection = (overrides: Partial<Collection> = {}): Collection => ({
  tenantId: TENANT,
  collectionId: ID,
  name: 'Verano',
  coverImageKey: null,
  coverImageUrl: null,
  products: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

export const image = (n: number, overrides: Partial<ProductImage> = {}): ProductImage => ({
  id: `img-${n}`,
  s3Key: `k/${n}.jpg`,
  url: `https://cdn.example.net/k/${n}.jpg`,
  isPrimary: n === 0,
  sortOrder: n,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

export const product = (productId: string, overrides: Partial<Product> = {}): Product => ({
  tenantId: TENANT,
  productId,
  categoryId: CATEGORY_ID,
  name: `Producto ${productId.slice(-1)}`,
  description: null,
  basePrice: 10,
  isActive: true,
  images: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

export const category = (overrides: Partial<Category> = {}): Category => ({
  tenantId: TENANT,
  categoryId: CATEGORY_ID,
  parentId: null,
  name: 'Ropa',
  slug: 'ropa',
  ...overrides,
});

interface EventOptions {
  id?: string;
  body?: unknown;
  query?: Record<string, string>;
  /** null = sin contexto del authorizer. */
  authorizer?: Record<string, string> | null;
}

/** Evento de API Gateway REST (v1) como lo entrega AWS después del authorizer. */
export const httpEvent = ({ id, body, query, authorizer }: EventOptions = {}) =>
  ({
    httpMethod: 'GET',
    resource: '/collections',
    path: '/collections',
    headers: {},
    pathParameters: id === undefined ? null : { id },
    queryStringParameters: query ?? null,
    body: body === undefined ? null : JSON.stringify(body),
    isBase64Encoded: false,
    requestContext:
      authorizer === null
        ? {}
        : {
            authorizer: authorizer ?? {
              principalId: 'sub-1',
              sub: 'sub-1',
              userId: 'user-1',
              tenantId: TENANT,
            },
          },
  }) as unknown as APIGatewayProxyEvent;

export const NO_TENANT = { sub: 'sub-1', userId: 'user-1', tenantId: '' };

export const parse = (result: APIGatewayProxyStructuredResultV2) => ({
  status: result.statusCode,
  body: JSON.parse(result.body as string),
});

export const silenceConsole = () => {
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
};
