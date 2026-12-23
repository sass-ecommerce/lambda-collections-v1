/**
 * Carga inicial: copia collections y collection_products de Postgres a
 * ctv-tbl-collections-write-<stage>, con los mismos UUID (los enlaces
 * compartidos de la tienda ya apuntan a ellos).
 *
 *   npm run backfill -- --stage dev            # simulación: solo muestra qué haría
 *   npm run backfill -- --stage dev --apply    # escribe y verifica
 *
 * - Lee la URL de Postgres del SecureString /<stage>/ctv/database/postgres-url
 *   (o de POSTGRES_URL si está definida). Nunca la imprime.
 * - Colecciones borradas: se copian con deletedAt (el stream no las publica).
 * - Productos de cada colección: solo los que siguen activos en Postgres
 *   (Nest dejaba la fila aunque el producto se borrara), con addedAt = la fecha
 *   en que se agregaron.
 * - No pisa ítems que ya existan: se informan y se saltan.
 * - Ejecutarla después del primer despliegue de stream-collections y del
 *   consumidor que escribe collections-read (el stream empieza en LATEST).
 */
import { isDeepStrictEqual } from 'node:util';
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { Client } from 'pg';
import { toCollectionItem } from '../src/data/collections.table';
import type { Collection } from '../src/models/collection';

const REGION = process.env.AWS_REGION ?? 'us-east-1';

interface CollectionRow {
  id: string;
  tenant_id: string;
  name: string;
  cover_image_key: string | null;
  cover_image_url: string | null;
  created_at: Date;
  updated_at: Date | null;
  deleted_at: Date | null;
}

interface MembershipRow {
  collection_id: string;
  product_id: string;
  created_at: Date;
}

const parseArgs = () => {
  const args = process.argv.slice(2);
  const stageIndex = args.indexOf('--stage');
  const stage = stageIndex >= 0 ? args[stageIndex + 1] : 'dev';
  if (!['dev', 'staging', 'prod'].includes(stage)) throw new Error(`Invalid --stage ${stage}`);
  return { stage, apply: args.includes('--apply') };
};

const getParameter = async (name: string, decrypt = false): Promise<string> => {
  const { Parameter } = await new SSMClient({ region: REGION }).send(
    new GetParameterCommand({ Name: name, WithDecryption: decrypt }),
  );
  if (!Parameter?.Value) throw new Error(`Parameter ${name} is empty`);
  return Parameter.Value;
};

const getPostgresUrl = async (stage: string): Promise<string> => {
  if (process.env.POSTGRES_URL) return process.env.POSTGRES_URL;
  const url = new URL(await getParameter(`/${stage}/ctv/database/postgres-url`, true));
  url.searchParams.delete('sslmode');
  return url.toString();
};

const main = async () => {
  const { stage, apply } = parseArgs();
  const table = `ctv-tbl-collections-write-${stage}`;
  console.log(`${apply ? 'APLICANDO' : 'SIMULACIÓN'} — Postgres → ${table}`);

  const pg = new Client({
    connectionString: await getPostgresUrl(stage),
    ssl: { rejectUnauthorized: false },
  });
  await pg.connect();
  const collectionRows = (
    await pg.query<CollectionRow>(
      `SELECT id, tenant_id, name, cover_image_key, cover_image_url, created_at, updated_at, deleted_at
         FROM collections ORDER BY created_at`,
    )
  ).rows;
  const membershipRows = (
    await pg.query<MembershipRow>(
      `SELECT cp.collection_id, cp.product_id, cp.created_at
         FROM collection_products cp
         JOIN products p ON p.id = cp.product_id AND p.deleted_at IS NULL AND p.tenant_id = cp.tenant_id
        ORDER BY cp.created_at`,
    )
  ).rows;
  await pg.end();

  const membersByCollection = new Map<string, MembershipRow[]>();
  for (const row of membershipRows) {
    membersByCollection.set(row.collection_id, [
      ...(membersByCollection.get(row.collection_id) ?? []),
      row,
    ]);
  }

  const collections: Collection[] = collectionRows.map((row) => ({
    tenantId: row.tenant_id,
    collectionId: row.id,
    name: row.name,
    coverImageKey: row.cover_image_key,
    coverImageUrl: row.cover_image_url,
    products: (membersByCollection.get(row.id) ?? []).map((member) => ({
      productId: member.product_id,
      addedAt: member.created_at.toISOString(),
    })),
    createdAt: row.created_at.toISOString(),
    ...(row.updated_at ? { updatedAt: row.updated_at.toISOString() } : {}),
    ...(row.deleted_at ? { deletedAt: row.deleted_at.toISOString() } : {}),
  }));

  const active = collections.filter((collection) => !collection.deletedAt);
  const items = collections.map(toCollectionItem);
  console.log(
    `Postgres: ${collections.length} colecciones (${active.length} activas), ${membershipRows.length} productos activos en colecciones → ${items.length} ítems`,
  );
  if (!apply) {
    console.log('Nada escrito. Repetir con --apply para cargar.');
    return;
  }

  const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  let written = 0;
  let skipped = 0;
  for (const item of items) {
    try {
      await dynamo.send(
        new PutCommand({
          TableName: table,
          Item: item,
          ConditionExpression: 'attribute_not_exists(sk)',
        }),
      );
      written++;
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
      skipped++;
      console.warn(`Ya existía, no se toca: ${item.tenantId} ${item.sk}`);
    }
  }

  let mismatches = 0;
  for (const expected of items) {
    const { Item } = await dynamo.send(
      new GetCommand({
        TableName: table,
        Key: { tenantId: expected.tenantId, sk: expected.sk },
        ConsistentRead: true,
      }),
    );
    if (!isDeepStrictEqual(JSON.parse(JSON.stringify(expected)), Item)) {
      mismatches++;
      console.error(`Distinto o faltante: ${expected.tenantId} ${expected.sk}`);
    }
  }
  console.log(`Escritos: ${written}. Saltados (ya existían): ${skipped}.`);
  console.log(
    mismatches === 0
      ? `OK: ${items.length} ítems verificados.`
      : `ATENCIÓN: ${mismatches} ítems difieren de Postgres (revisar si son los que ya existían).`,
  );
  if (mismatches > 0) process.exitCode = 1;
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
