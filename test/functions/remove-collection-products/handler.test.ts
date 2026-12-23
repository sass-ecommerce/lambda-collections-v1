import { collectionsRepo } from '../../../src/data/collections.repository';
import { handler } from '../../../src/functions/remove-collection-products';
import { collection, httpEvent, ID, P1, P2, P3, parse, silenceConsole } from '../../support/mocks';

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

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
  repo.findById.mockResolvedValue(
    collection({
      products: [
        { productId: P1, addedAt: '2026-01-01T00:00:00.000Z' },
        { productId: P2, addedAt: '2026-01-02T00:00:00.000Z' },
      ],
    }),
  );
});

const remove = async (productIds: unknown) =>
  parse(await handler(httpEvent({ id: ID, body: { productIds } })));

it('quita los que estaban y responde 200 con cuántos', async () => {
  expect(await remove([P2, P3])).toEqual({
    status: 200,
    body: {
      code: 200,
      message: 'Products removed from collection successfully',
      data: { removed: 1 },
    },
  });
  expect(repo.replace.mock.calls[0][1].products.map((p) => p.productId)).toEqual([P1]);
});

it('ninguno estaba → removed 0 sin escribir; colección inexistente → 404', async () => {
  expect((await remove([P3])).body.data).toEqual({ removed: 0 });
  expect(repo.replace).not.toHaveBeenCalled();
  repo.findById.mockResolvedValue(null);
  expect((await remove([P1])).body.code).toBe(60);
});
