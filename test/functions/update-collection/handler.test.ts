import { CollectionConflictError, collectionsRepo } from '../../../src/data/collections.repository';
import { productsReader } from '../../../src/data/products.reader';
import { handler } from '../../../src/functions/update-collection';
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
const COVER = `${TENANT}/collections/${ID}/portada.jpg`;

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
  repo.findById.mockResolvedValue(collection());
  products.listByTenant.mockResolvedValue([]);
});

const update = async (body: unknown) => parse(await handler(httpEvent({ id: ID, body })));

it('cambia nombre y portada (url de CloudFront) y responde la colección', async () => {
  const { status, body } = await update({ name: 'Invierno', coverImageKey: COVER });

  expect(status).toBe(200);
  expect(body.message).toBe('Collection updated successfully');
  expect(body.data).toMatchObject({
    name: 'Invierno',
    coverImageKey: COVER,
    coverImageUrl: `https://cdn.example.net/${COVER}`,
    updatedAt: expect.any(String),
  });
  const [previous, next] = repo.replace.mock.calls[0];
  expect(previous).toEqual(collection());
  expect(next.updatedAt! > previous.createdAt).toBe(true);
});

it('coverImageKey null quita la portada; sin el campo no se toca', async () => {
  repo.findById.mockResolvedValue(collection({ coverImageKey: COVER, coverImageUrl: 'u' }));
  await update({ coverImageKey: null });
  expect(repo.replace.mock.calls[0][1]).toMatchObject({ coverImageKey: null, coverImageUrl: null });

  await update({ name: 'X' });
  expect(repo.replace.mock.calls[1][1]).toMatchObject({ name: 'X', coverImageKey: COVER });
});

it('portada fuera de la carpeta de la colección → 400 código 65', async () => {
  const result = await update({ coverImageKey: `${TENANT}/products/x/a.jpg` });
  expect(result.status).toBe(400);
  expect(result.body.code).toBe(65);
  expect(repo.replace).not.toHaveBeenCalled();
});

it('si otro la cambió en paralelo vuelve a leer y reintenta; borrada → 404', async () => {
  repo.replace.mockRejectedValueOnce(new CollectionConflictError([ID])).mockResolvedValueOnce();
  expect((await update({ name: 'X' })).status).toBe(200);
  expect(repo.findById).toHaveBeenCalledTimes(2);

  repo.findById.mockResolvedValue(collection({ deletedAt: '2026-02-01T00:00:00.000Z' }));
  expect((await update({ name: 'X' })).body.code).toBe(60);
});
