const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

/** Acepta el dominio con o sin esquema: "xxx.cloudfront.net" o "https://xxx.cloudfront.net/". */
const toBaseUrl = (domain: string): string =>
  (/^https?:\/\//i.test(domain) ? domain : `https://${domain}`).replace(/\/+$/, '');

/**
 * Variables de entorno. Cada función recibe solo las que usa (Terraform), por
 * eso se leen al acceder y no al importar el módulo.
 */
export const config = {
  region: process.env.REGION ?? process.env.AWS_REGION ?? 'us-east-1',
  /** ctv-tbl-collections-write-<env>. */
  get collectionsTable(): string {
    return requireEnv('DYNAMODB_TABLE_COLLECTIONS_WRITE');
  },
  /** ctv-tbl-collections-read-<env> (la llena lambda-event-rule-v1; solo lectura, para /store). */
  get collectionsReadTable(): string {
    return requireEnv('DYNAMODB_TABLE_COLLECTIONS_READ');
  },
  /** ctv-tbl-products-write-<env> (de lambda-products-v1; solo lectura). */
  get productsTable(): string {
    return requireEnv('DYNAMODB_TABLE_PRODUCTS_WRITE');
  },
  /** ctv-tbl-categories-write-<env> (de lambda-categories-v1; solo lectura). */
  get categoriesTable(): string {
    return requireEnv('DYNAMODB_TABLE_CATEGORIES_WRITE');
  },
  /** CDN de los archivos subidos (coverImageUrl). */
  get cloudfrontBaseUrl(): string {
    return toBaseUrl(requireEnv('CLOUDFRONT_DOMAIN'));
  },
  /** Solo en local (serverless-offline): en AWS el token lo valida lambda-authorizer-v1. */
  get cognitoUserPoolId(): string {
    return requireEnv('COGNITO_USER_POOL_ID');
  },
  get cognitoClientId(): string {
    return requireEnv('COGNITO_CLIENT_ID');
  },
  /** Bus de EventBridge (stream-collections). */
  get eventBusArn(): string {
    return requireEnv('EVENT_BUS_ARN');
  },
};
