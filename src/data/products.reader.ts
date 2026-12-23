import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { Product } from '../models/product';
import { config } from '../shared/config';
import { fromProductItem, PRODUCT_SK_PREFIX } from './products.table';

/**
 * Lectura de los productos del tenant en ctv-tbl-products-write-<env>
 * (decisión de la fase 4: la tabla de escritura del otro módulo, en solo
 * lectura, para validar con datos al día). Nunca escribe.
 */
export interface ProductsReader {
  /** Todos los productos del tenant, también los borrados. */
  listByTenant(tenantId: string): Promise<Product[]>;
}

interface DocumentClient {
  send(command: unknown): Promise<unknown>;
}

export class DynamoProductsReader implements ProductsReader {
  constructor(
    private readonly client: DocumentClient,
    private readonly table: () => string,
  ) {}

  async listByTenant(tenantId: string): Promise<Product[]> {
    const products: Product[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = (await this.client.send(
        new QueryCommand({
          TableName: this.table(),
          KeyConditionExpression: 'tenantId = :tenantId AND begins_with(sk, :prefix)',
          ExpressionAttributeValues: { ':tenantId': tenantId, ':prefix': PRODUCT_SK_PREFIX },
          ConsistentRead: true,
          ExclusiveStartKey: startKey,
        }),
      )) as { Items?: Record<string, unknown>[]; LastEvaluatedKey?: Record<string, unknown> };
      for (const item of page.Items ?? []) {
        const product = fromProductItem(item);
        if (product) products.push(product);
      }
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return products;
  }
}

let instance: ProductsReader | undefined;
const getInstance = (): ProductsReader =>
  (instance ??= new DynamoProductsReader(
    DynamoDBDocumentClient.from(new DynamoDBClient({ region: config.region })),
    () => config.productsTable,
  ));

/** Lector de productos; el cliente se crea al primer uso. */
export const productsReader: ProductsReader = {
  listByTenant: (...args) => getInstance().listByTenant(...args),
};
