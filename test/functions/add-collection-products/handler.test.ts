import { collectionsRepo } from '../../../src/data/collections.repository';
import { productsReader } from '../../../src/data/products.reader';
import { handler } from '../../../src/functions/add-collection-products';
import {
  collection,
  httpEvent,
  ID,
  P1,
  P2,
  P3,
  parse,
  product,
  silenceConsole,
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

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
  repo.findById.mockResolvedValue(
    collection({ products: [{ productId: P1, addedAt: '2026-01-01T00:00:00.000Z' }] }),
  );
  products.listByTenant.mockResolvedValue([
    product(P1),
    product(P2, { isActive: false }),
    product(P3, { deletedAt: '2026-01-02T00:00:00.000Z' }),
  ]);
});

const add = async (productIds: unknown) =>
  parse(await handler(httpEvent({ id: ID, body: { productIds } })));

it('agrega solo los que no estaban (también inactivos) y responde 201 con cuántos', async () => {
  expect(await add([P1, P2, P2])).toEqual({
    status: 201,
    body: { code: 201, message: 'Products added to collection successfully', data: { added: 1 } },
  });
  const next = repo.replace.mock.calls[0][1];
  expect(next.products.map((p) => p.productId)).toEqual([P1, P2]);
  expect(next.products[1].addedAt).toBe(next.updatedAt);
});

it('si ya estaban todos no escribe y responde added 0', async () => {
  expect((await add([P1])).body.data).toEqual({ added: 0 });
  expect(repo.replace).not.toHaveBeenCalled();
});

it('productos borrados o de otra tienda → 422 código 62 con esas ids', async () => {
  const other = '00000000-0000-4000-8000-000000000009';
  expect(await add([P2, P3, other])).toEqual({
    status: 422,
    body: {
      code: 62,
      message: 'One or more products do not exist in this tenant',
      errors: [P3, other],
    },
  });
  expect(repo.replace).not.toHaveBeenCalled();
});

it('primero la colección (60), luego los productos', async () => {
  repo.findById.mockResolvedValue(null);
  expect((await add([P3])).body.code).toBe(60);
});
