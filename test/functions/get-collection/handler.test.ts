import { collectionsRepo } from '../../../src/data/collections.repository';
import { productsReader } from '../../../src/data/products.reader';
import { handler } from '../../../src/functions/get-collection';
import { collection, httpEvent, ID, parse, silenceConsole, TENANT } from '../../support/mocks';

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
  products.listByTenant.mockResolvedValue([]);
});

it('devuelve la colección', async () => {
  repo.findById.mockResolvedValue(collection({ updatedAt: '2026-01-02T00:00:00.000Z' }));
  const { status, body } = parse(await handler(httpEvent({ id: ID })));
  expect(status).toBe(200);
  expect(body.data).toMatchObject({
    id: ID,
    tenantId: TENANT,
    updatedAt: '2026-01-02T00:00:00.000Z',
  });
  expect(repo.findById).toHaveBeenCalledWith(TENANT, ID);
});

it.each([null, collection({ deletedAt: '2026-02-01T00:00:00.000Z' })])(
  'inexistente o borrada → 404 código 60',
  async (found) => {
    repo.findById.mockResolvedValue(found);
    expect(parse(await handler(httpEvent({ id: ID })))).toEqual({
      status: 404,
      body: { code: 60, message: `Collection '${ID}' not found`, errors: null },
    });
  },
);

it('id que no es UUID → 400', async () => {
  expect(parse(await handler(httpEvent({ id: 'abc' }))).body.message).toBe(
    'Validation failed (uuid is expected)',
  );
});
