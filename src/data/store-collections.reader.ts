import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type {
  StoreCollection,
  StoreCollectionListItem,
  StoreCollectionPage,
} from '../models/store-collection';
import { config } from '../shared/config';

/**
 * Lectura de ctv-tbl-collections-read-<env> para la tienda pública. La llena
 * event-rule-collections (lambda-event-rule-v1); aquí nunca se escribe. Clave:
 * tenantId (partición) + collectionId.
 * Las borradas quedan en la tabla con deletedAt: no se entregan.
 */
export interface StoreCollectionsReader {
  /** Hasta `limit` colecciones; `lastId` es null si no hay más. */
  listPage(tenantId: string, limit: number, after?: string): Promise<StoreCollectionPage>;
  findById(tenantId: string, collectionId: string): Promise<StoreCollection | null>;
}

interface DocumentClient {
  send(command: unknown): Promise<unknown>;
}

type Item = Record<string, unknown>;

const VISIBLE = 'attribute_not_exists(deletedAt)';

const isVisible = (item: Item): boolean => !item.deletedAt;

const toStoreCollection = (item: Item): StoreCollection => ({
  collectionId: item.collectionId as string,
  name: item.name as string,
  coverImageUrl: (item.coverImageUrl as string | null | undefined) ?? null,
  productIds: (item.productIds as string[] | undefined) ?? [],
  createdAt: item.createdAt as string,
});

const toListItem = (item: Item): StoreCollectionListItem => {
  const { productIds, ...collection } = toStoreCollection(item);
  return { ...collection, productCount: productIds.length };
};

export class DynamoStoreCollectionsReader implements StoreCollectionsReader {
  constructor(
    private readonly client: DocumentClient,
    private readonly table: () => string,
  ) {}

  /**
   * DynamoDB filtra después de aplicar Limit, así que una página puede venir
   * corta: se sigue leyendo hasta juntar uno más que `limit`, que además dice
   * si queda algo por mostrar.
   */
  async listPage(tenantId: string, limit: number, after?: string): Promise<StoreCollectionPage> {
    const items: Item[] = [];
    let startKey: Item | undefined = after ? { tenantId, collectionId: after } : undefined;
    do {
      const page = (await this.client.send(
        new QueryCommand({
          TableName: this.table(),
          KeyConditionExpression: 'tenantId = :tenantId',
          FilterExpression: VISIBLE,
          ExpressionAttributeValues: { ':tenantId': tenantId },
          Limit: limit + 1,
          ExclusiveStartKey: startKey,
        }),
      )) as { Items?: Item[]; LastEvaluatedKey?: Item };
      items.push(...(page.Items ?? []));
      startKey = page.LastEvaluatedKey;
    } while (startKey && items.length <= limit);

    const visible = items.slice(0, limit).map(toListItem);
    return {
      items: visible,
      lastId: items.length > limit ? visible[visible.length - 1].collectionId : null,
    };
  }

  async findById(tenantId: string, collectionId: string): Promise<StoreCollection | null> {
    const { Item: item } = (await this.client.send(
      new GetCommand({ TableName: this.table(), Key: { tenantId, collectionId } }),
    )) as { Item?: Item };
    return item && isVisible(item) ? toStoreCollection(item) : null;
  }
}

let instance: StoreCollectionsReader | undefined;
const getInstance = (): StoreCollectionsReader =>
  (instance ??= new DynamoStoreCollectionsReader(
    DynamoDBDocumentClient.from(new DynamoDBClient({ region: config.region })),
    () => config.collectionsReadTable,
  ));

/** Lector de la tabla; el cliente se crea al primer uso. */
export const storeCollectionsReader: StoreCollectionsReader = {
  listPage: (...args) => getInstance().listPage(...args),
  findById: (...args) => getInstance().findById(...args),
};
