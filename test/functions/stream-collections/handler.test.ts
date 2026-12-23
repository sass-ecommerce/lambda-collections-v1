import { marshall } from '@aws-sdk/util-dynamodb';
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { collectionEventsPublisher } from '../../../src/data/collection-events.publisher';
import { toCollectionItem } from '../../../src/data/collections.table';
import { handler } from '../../../src/functions/stream-collections';
import type { Collection } from '../../../src/models/collection';
import { collection, ID, P1, P2, silenceConsole, TENANT } from '../../support/mocks';

jest.mock('../../../src/data/collection-events.publisher', () => ({
  collectionEventsPublisher: { publish: jest.fn() },
}));

const publisher = jest.mocked(collectionEventsPublisher);
const streamImage = (c: Collection) =>
  marshall(toCollectionItem(c), { removeUndefinedValues: true });

const record = (
  eventName: DynamoDBRecord['eventName'],
  before: Collection | null,
  after: Collection | null,
  seq = '1',
): DynamoDBRecord =>
  ({
    eventName,
    dynamodb: {
      SequenceNumber: seq,
      ...(before ? { OldImage: streamImage(before) } : {}),
      ...(after ? { NewImage: streamImage(after) } : {}),
    },
  }) as DynamoDBRecord;

const run = (...records: DynamoDBRecord[]) => handler({ Records: records } as DynamoDBStreamEvent);
const published = () => publisher.publish.mock.calls.map(([event]) => event);

const LATER = '2026-01-05T00:00:00.000Z';
const withProducts = collection({
  products: [
    { productId: P1, addedAt: '2026-01-01T00:00:00.000Z' },
    { productId: P2, addedAt: '2026-01-02T00:00:00.000Z' },
  ],
});

beforeEach(() => {
  jest.resetAllMocks();
  silenceConsole();
  publisher.publish.mockResolvedValue('event-1');
});

it('alta → collection.created con la foto completa (productIds del más reciente) y versión', async () => {
  await run(record('INSERT', null, withProducts));
  expect(published()).toEqual([
    {
      detailType: 'collection.created',
      detail: {
        collectionId: ID,
        tenantId: TENANT,
        name: 'Verano',
        coverImageKey: null,
        coverImageUrl: null,
        productIds: [P2, P1],
        createdAt: withProducts.createdAt,
        updatedAt: withProducts.createdAt,
      },
    },
  ]);
});

it('cambio → collection.updated; borrado → collection.deleted; sin versión nueva no publica', async () => {
  await run(
    record('MODIFY', withProducts, { ...withProducts, products: [], updatedAt: LATER }),
    record('MODIFY', withProducts, { ...withProducts, deletedAt: LATER, updatedAt: LATER }),
    record('MODIFY', withProducts, withProducts),
    record('INSERT', null, { ...withProducts, deletedAt: LATER }),
  );
  const events = published();
  expect(events.map((e) => e.detailType)).toEqual(['collection.updated', 'collection.deleted']);
  expect(events[0].detail).toMatchObject({ productIds: [], updatedAt: LATER });
  expect(events[1].detail).toEqual({ collectionId: ID, tenantId: TENANT, deletedAt: LATER });
});

it('si falla la publicación devuelve ese registro para reintentar en orden', async () => {
  publisher.publish.mockRejectedValueOnce(new Error('throttled'));
  const result = await run(
    record('INSERT', null, withProducts, '7'),
    record('INSERT', null, withProducts, '8'),
  );
  expect(result).toEqual({ batchItemFailures: [{ itemIdentifier: '7' }] });
});
