import { collectionsRepo } from '../../../src/data/collections.repository';
import { handler } from '../../../src/functions/create-collection';
import { httpEvent, NO_TENANT, parse, silenceConsole, TENANT } from '../../support/mocks';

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
});

it('crea la colección vacía y responde 201 con su forma de Nest', async () => {
  const { status, body } = await parse(await handler(httpEvent({ body: { name: 'Verano' } })));

  expect(status).toBe(201);
  expect(body.message).toBe('Collection created successfully');
  const [saved] = repo.create.mock.calls[0];
  expect(saved).toMatchObject({
    tenantId: TENANT,
    name: 'Verano',
    products: [],
    coverImageKey: null,
  });
  expect(saved).not.toHaveProperty('updatedAt');
  expect(body.data).toEqual({
    id: saved.collectionId,
    tenantId: TENANT,
    name: 'Verano',
    coverImageKey: null,
    coverImageUrl: null,
    previewImageUrls: [],
    productsCount: 0,
    createdAt: saved.createdAt,
    updatedAt: null,
  });
});

it('nombre vacío, largo o campos de más → 400', async () => {
  const { body } = parse(await handler(httpEvent({ body: { name: 'x'.repeat(256), color: 1 } })));
  expect(body.errors).toEqual([
    'property color should not exist',
    'name must be shorter than or equal to 255 characters',
  ]);
  expect(parse(await handler(httpEvent({ body: {} }))).body.errors).toEqual([
    'name should not be empty',
  ]);
});

it('usuario sin tienda → 403 código 64', async () => {
  expect(
    parse(await handler(httpEvent({ body: { name: 'X' }, authorizer: NO_TENANT }))).body.code,
  ).toBe(64);
});
