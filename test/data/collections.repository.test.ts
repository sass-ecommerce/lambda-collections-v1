import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  CollectionConflictError,
  DynamoCollectionsRepository,
} from '../../src/data/collections.repository';
import { collection, ID, OTHER_ID } from '../support/mocks';

const TABLE = 'ctv-tbl-collections-write-test';
const client = { send: jest.fn() };
const repository = new DynamoCollectionsRepository(client as never, () => TABLE);
const input = (call = 0) => client.send.mock.calls[call][0].input;

beforeEach(() => client.send.mockReset());

it('replace exige la misma versión: sin updatedAt la primera vez, igual después', async () => {
  client.send.mockResolvedValue({});
  await repository.replace(collection(), collection({ updatedAt: 'v1' }));
  expect(input(0).ConditionExpression).toBe(
    'attribute_exists(sk) AND attribute_not_exists(deletedAt) AND attribute_not_exists(updatedAt)',
  );
  expect(input(0).ExpressionAttributeValues).toBeUndefined();

  await repository.replace(collection({ updatedAt: 'v1' }), collection({ updatedAt: 'v2' }));
  expect(input(1)).toMatchObject({
    ConditionExpression:
      'attribute_exists(sk) AND attribute_not_exists(deletedAt) AND updatedAt = :previous',
    ExpressionAttributeValues: { ':previous': 'v1' },
  });

  client.send.mockRejectedValue(
    new ConditionalCheckFailedException({ message: 'x', $metadata: {} }),
  );
  await expect(repository.replace(collection(), collection())).rejects.toBeInstanceOf(
    CollectionConflictError,
  );
});

it('softDeleteMany: una transacción; informa las que ya no estaban activas', async () => {
  client.send.mockResolvedValue({});
  await repository.softDeleteMany([collection(), collection({ collectionId: OTHER_ID })], 'd');
  expect(input().TransactItems).toHaveLength(2);
  expect(input().TransactItems[0].Update).toMatchObject({
    Key: { tenantId: 'tenant-1', sk: `COLLECTION#${ID}` },
    UpdateExpression: 'SET deletedAt = :deletedAt, updatedAt = :deletedAt',
  });

  client.send.mockRejectedValue(
    new TransactionCanceledException({
      message: 'x',
      $metadata: {},
      CancellationReasons: [{ Code: 'None' }, { Code: 'ConditionalCheckFailed' }],
    }),
  );
  await expect(
    repository.softDeleteMany([collection(), collection({ collectionId: OTHER_ID })], 'd'),
  ).rejects.toEqual(new CollectionConflictError([OTHER_ID]));
});
