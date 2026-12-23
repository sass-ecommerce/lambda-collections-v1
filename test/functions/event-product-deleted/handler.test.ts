import type { EventBridgeEvent } from 'aws-lambda';
import { collectionsRepo } from '../../../src/data/collections.repository';
import { handler } from '../../../src/functions/event-product-deleted';
import { collection, ID, OTHER_ID, P1, P2, silenceConsole, TENANT } from '../../support/mocks';

jest.mock('../../../src/data/collections.repository', () =>
  require('../../support/mocks').repositoryModule(),
);

const repo = jest.mocked(collectionsRepo);

const event = { detail: { tenantId: TENANT, productId: P1 } } as EventBridgeEvent<
  'product.deleted',
  { tenantId: string; productId: string }
>;

const withP1 = collection({
  products: [
    { productId: P1, addedAt: '2026-01-01T00:00:00.000Z' },
    { productId: P2, addedAt: '2026-01-02T00:00:00.000Z' },
  ],
});

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
});

it('saca el producto solo de las colecciones activas que lo tienen', async () => {
  repo.listByTenant.mockResolvedValue([
    withP1,
    collection({ collectionId: OTHER_ID }),
    { ...withP1, collectionId: 'borrada', deletedAt: '2026-01-03T00:00:00.000Z' },
  ]);
  repo.findById.mockResolvedValue(withP1);

  await handler(event);

  expect(repo.findById).toHaveBeenCalledTimes(1);
  expect(repo.findById).toHaveBeenCalledWith(TENANT, ID);
  expect(repo.replace.mock.calls[0][1].products.map((p) => p.productId)).toEqual([P2]);
});

it('si la colección se borró mientras tanto no falla; otros errores sí (EventBridge reintenta)', async () => {
  repo.listByTenant.mockResolvedValue([withP1]);
  repo.findById.mockResolvedValue(null);
  await expect(handler(event)).resolves.toBeUndefined();

  repo.findById.mockResolvedValue(withP1);
  repo.replace.mockRejectedValue(new Error('throttled'));
  await expect(handler(event)).rejects.toThrow('throttled');
});
