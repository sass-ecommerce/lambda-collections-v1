import { categoriesReader } from '../../../src/data/categories.reader';
import { collectionsRepo } from '../../../src/data/collections.repository';
import { productsReader } from '../../../src/data/products.reader';
import { handler } from '../../../src/functions/list-collection-products';
import {
  category,
  CATEGORY_ID,
  collection,
  httpEvent,
  ID,
  image,
  P1,
  P2,
  P3,
  parse,
  product,
  silenceConsole,
  TENANT,
} from '../../support/mocks';

jest.mock('../../../src/data/collections.repository', () =>
  require('../../support/mocks').repositoryModule(),
);
jest.mock('../../../src/data/products.reader', () =>
  require('../../support/mocks').productsModule(),
);
jest.mock('../../../src/data/categories.reader', () =>
  require('../../support/mocks').categoriesModule(),
);

const repo = jest.mocked(collectionsRepo);
const products = jest.mocked(productsReader);
const categories = jest.mocked(categoriesReader);

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
  repo.findById.mockResolvedValue(
    collection({
      products: [
        { productId: P1, addedAt: '2026-01-01T00:00:00.000Z' },
        { productId: P2, addedAt: '2026-01-03T00:00:00.000Z' },
        { productId: P3, addedAt: '2026-01-02T00:00:00.000Z' },
      ],
    }),
  );
  products.listByTenant.mockResolvedValue([
    product(P1, { images: [image(0)] }),
    product(P2),
    product(P3, { deletedAt: '2026-01-04T00:00:00.000Z' }),
  ]);
  categories.listByTenant.mockResolvedValue([category()]);
});

const list = async (query?: Record<string, string>) =>
  parse(await handler(httpEvent({ id: ID, query })));

it('productos activos, último agregado primero, con categoría e imágenes, paginados', async () => {
  const { status, body } = await list();

  expect(status).toBe(200);
  expect(body.message).toBe('Collection products retrieved successfully');
  expect(body.data.products.map((p: { id: string }) => p.id)).toEqual([P2, P1]);
  expect(body.data.meta).toEqual({ total: 2, page: 1, limit: 10, totalPages: 1 });
  expect(body.data.products[1]).toMatchObject({
    tenantId: TENANT,
    category: { id: CATEGORY_ID, parentId: null, name: 'Ropa', slug: 'ropa' },
    images: [{ id: 'img-0', productId: P1, tenantId: TENANT, deletedAt: null }],
  });

  const page2 = await list({ page: '2', limit: '1' });
  expect(page2.body.data.products.map((p: { id: string }) => p.id)).toEqual([P1]);
});

it('colección inexistente → 404 código 60; query inválido → 400', async () => {
  expect((await list({ page: '-1' })).body.errors).toEqual(['page must be a positive number']);
  repo.findById.mockResolvedValue(null);
  expect((await list()).body.code).toBe(60);
});
