import {
  ConditionalCheckFailedException,
  DynamoDBClient,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import type { Collection } from '../models/collection';
import { config } from '../shared/config';
import {
  COLLECTION_SK_PREFIX,
  collectionSk,
  fromCollectionItem,
  toCollectionItem,
} from './collections.table';

/** La colección cambió (o se borró) entre la lectura y la escritura. */
export class CollectionConflictError extends Error {
  constructor(public readonly collectionIds: string[]) {
    super(`Collections changed concurrently: ${collectionIds.join(', ')}`);
    this.name = 'CollectionConflictError';
  }
}

/** Máximo de ítems de una transacción de DynamoDB. */
export const MAX_TRANSACTION_ITEMS = 100;

export interface CollectionsRepository {
  /** Todas las colecciones del tenant, también las borradas. */
  listByTenant(tenantId: string): Promise<Collection[]>;
  findById(tenantId: string, collectionId: string): Promise<Collection | null>;
  create(collection: Collection): Promise<void>;
  /**
   * Reemplaza la colección si sigue activa y nadie la cambió desde que se leyó
   * (`previous.updatedAt`). Si no, lanza CollectionConflictError.
   */
  replace(previous: Collection, next: Collection): Promise<void>;
  /**
   * Borrado lógico de todas o ninguna (una transacción, hasta 100). Si alguna ya
   * no está activa, lanza CollectionConflictError con esas.
   */
  softDeleteMany(collections: Collection[], deletedAt: string): Promise<void>;
}

interface DocumentClient {
  send(command: unknown): Promise<unknown>;
}

const ACTIVE = 'attribute_exists(sk) AND attribute_not_exists(deletedAt)';

/** Condición de "nadie la cambió": la misma versión que se leyó. */
const sameVersion = (previous: Collection) =>
  previous.updatedAt === undefined
    ? { condition: `${ACTIVE} AND attribute_not_exists(updatedAt)`, values: undefined }
    : {
        condition: `${ACTIVE} AND updatedAt = :previous`,
        values: { ':previous': previous.updatedAt },
      };

export class DynamoCollectionsRepository implements CollectionsRepository {
  constructor(
    private readonly client: DocumentClient,
    private readonly table: () => string,
  ) {}

  async listByTenant(tenantId: string): Promise<Collection[]> {
    const collections: Collection[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = (await this.client.send(
        new QueryCommand({
          TableName: this.table(),
          KeyConditionExpression: 'tenantId = :tenantId AND begins_with(sk, :prefix)',
          ExpressionAttributeValues: { ':tenantId': tenantId, ':prefix': COLLECTION_SK_PREFIX },
          ConsistentRead: true,
          ExclusiveStartKey: startKey,
        }),
      )) as { Items?: Record<string, unknown>[]; LastEvaluatedKey?: Record<string, unknown> };
      for (const item of page.Items ?? []) {
        const collection = fromCollectionItem(item);
        if (collection) collections.push(collection);
      }
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return collections;
  }

  async findById(tenantId: string, collectionId: string): Promise<Collection | null> {
    const result = (await this.client.send(
      new GetCommand({
        TableName: this.table(),
        Key: { tenantId, sk: collectionSk(collectionId) },
        ConsistentRead: true,
      }),
    )) as { Item?: Record<string, unknown> };
    return fromCollectionItem(result.Item);
  }

  async create(collection: Collection): Promise<void> {
    await this.client.send(
      new PutCommand({
        TableName: this.table(),
        Item: toCollectionItem(collection),
        ConditionExpression: 'attribute_not_exists(sk)',
      }),
    );
  }

  async replace(previous: Collection, next: Collection): Promise<void> {
    const { condition, values } = sameVersion(previous);
    try {
      await this.client.send(
        new PutCommand({
          TableName: this.table(),
          Item: toCollectionItem(next),
          ConditionExpression: condition,
          ...(values ? { ExpressionAttributeValues: values } : {}),
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        throw new CollectionConflictError([previous.collectionId]);
      }
      throw error;
    }
  }

  async softDeleteMany(collections: Collection[], deletedAt: string): Promise<void> {
    if (collections.length > MAX_TRANSACTION_ITEMS) {
      throw new Error(`Cannot delete more than ${MAX_TRANSACTION_ITEMS} collections at once`);
    }
    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: collections.map((collection) => ({
            Update: {
              TableName: this.table(),
              Key: { tenantId: collection.tenantId, sk: collectionSk(collection.collectionId) },
              UpdateExpression: 'SET deletedAt = :deletedAt, updatedAt = :deletedAt',
              ConditionExpression: ACTIVE,
              ExpressionAttributeValues: { ':deletedAt': deletedAt },
            },
          })),
        }),
      );
    } catch (error) {
      if (error instanceof TransactionCanceledException) {
        const failed = (error.CancellationReasons ?? []).flatMap((reason, index) =>
          reason.Code === 'ConditionalCheckFailed' ? [collections[index].collectionId] : [],
        );
        if (failed.length) throw new CollectionConflictError(failed);
      }
      throw error;
    }
  }
}

let instance: CollectionsRepository | undefined;
const getInstance = (): CollectionsRepository =>
  (instance ??= new DynamoCollectionsRepository(
    DynamoDBDocumentClient.from(new DynamoDBClient({ region: config.region }), {
      marshallOptions: { removeUndefinedValues: true },
    }),
    () => config.collectionsTable,
  ));

/** Repositorio de la tabla; el cliente se crea al primer uso. */
export const collectionsRepo: CollectionsRepository = {
  listByTenant: (...args) => getInstance().listByTenant(...args),
  findById: (...args) => getInstance().findById(...args),
  create: (...args) => getInstance().create(...args),
  replace: (...args) => getInstance().replace(...args),
  softDeleteMany: (...args) => getInstance().softDeleteMany(...args),
};
