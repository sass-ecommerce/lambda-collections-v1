import { CollectionConflictError, collectionsRepo } from '../../../src/data/collections.repository';
import { handler } from '../../../src/functions/delete-collections';
import { collection, httpEvent, ID, OTHER_ID, parse, silenceConsole } from '../../support/mocks';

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
  repo.findById.mockImplementation(async (_tenantId, id) => collection({ collectionId: id }));
});

const remove = async (body: unknown) => parse(await handler(httpEvent({ body })));

it('borra todas (sin repetidas) en una transacción y responde cuántas', async () => {
  expect(await remove({ ids: [ID, OTHER_ID, ID] })).toEqual({
    status: 200,
    body: { code: 200, message: 'Collections deleted successfully', data: { deleted: 2 } },
  });
  const [batch] = repo.softDeleteMany.mock.calls[0];
  expect(batch.map((c) => c.collectionId)).toEqual([ID, OTHER_ID]);
});

it('si alguna no existe o está borrada → 404 código 63 con esas ids, sin borrar ninguna', async () => {
  repo.findById.mockImplementation(async (_tenantId, id) =>
    id === OTHER_ID ? collection({ collectionId: id, deletedAt: 'x' }) : collection(),
  );
  expect(await remove({ ids: [ID, OTHER_ID] })).toEqual({
    status: 404,
    body: { code: 63, message: 'One or more collections were not found', errors: [OTHER_ID] },
  });
  expect(repo.softDeleteMany).not.toHaveBeenCalled();
});

it('borrada en paralelo → 404 código 63', async () => {
  repo.softDeleteMany.mockRejectedValue(new CollectionConflictError([ID]));
  expect((await remove({ ids: [ID] })).body).toMatchObject({ code: 63, errors: [ID] });
});

it('ids inválidas → 400', async () => {
  expect((await remove({ ids: [] })).body.errors).toEqual(['ids should not be empty']);
  expect((await remove({ ids: ['x'] })).body.errors).toEqual(['each value in ids must be a UUID']);
  expect((await remove({})).body.errors).toEqual(['ids must be an array']);
});
