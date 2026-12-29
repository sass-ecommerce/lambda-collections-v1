# CLAUDE.md

Guía para Claude Code (claude.ai/code) al trabajar en este repositorio.

## Qué es

Migración a serverless del módulo `collections` de `backend-chapa-tu-venta` (Nest), con escritura en **DynamoDB** (sin espejo en Postgres). Sigue `../LAMBDA-ARCHITECTURE.md`: **una Lambda por endpoint** con hexagonal ligera. Mismo contrato que `/api/collections` (app de vendedores):

| Función (`src/functions/`) | Ruta | Respuesta |
| --- | --- | --- |
| `create-collection` | `POST /collections` | 201, la colección; body `{ name }` |
| `list-collections` | `GET /collections` | 200, las colecciones (más nuevas primero) |
| `delete-collections` | `DELETE /collections` | 200, `{ deleted }`; body `{ ids }` (borrado lógico, todas o ninguna) |
| `get-collection` | `GET /collections/{id}` | 200, la colección |
| `update-collection` | `PATCH /collections/{id}` | 200, la colección; body `{ name?, coverImageKey? }` (`null` quita la portada) |
| `list-collection-products` | `GET /collections/{id}/products` | 200, `{ products, meta }`; query `page`, `limit` |
| `add-collection-products` | `POST /collections/{id}/products` | 201, `{ added }`; body `{ productIds }` |
| `remove-collection-products` | `DELETE /collections/{id}/products` | 200, `{ removed }`; body `{ productIds }` |
| `list-store-collections` | `GET /store/collections` (pública) | 200, `{ items, nextToken }` con `productCount`; query `tenantId`, `limit` (1–100), `nextToken` |
| `get-store-collection` | `GET /store/collections/{id}` (pública) | 200, la colección con `productIds` |
| `stream-collections` | stream de la tabla | publica `collection.created`, `collection.updated`, `collection.deleted` |
| `event-product-deleted` | `product.deleted` (EventBridge) | saca el producto de las colecciones del tenant |

La colección sale como en Nest: `{ id, tenantId, name, coverImageKey, coverImageUrl, previewImageUrls (hasta 4 fotos de sus productos), productsCount, createdAt, updatedAt | null }`.

Errores de negocio (los de Nest): 60 colección no encontrada (404), 62 productos que no son de la tienda (422, `errors` = ids), 63 colecciones no encontradas al borrar (404, `errors` = ids). Nuevos: 64 usuario sin tienda (403), 65 portada fuera de la carpeta de la colección (400).

**Tienda pública** (`*store*`, la usa customer-web): sin token, así que nunca debe exponer datos internos. Responde una lista cerrada de campos (`models/store-collection.ts`) y oculta las borradas. `productCount` y `productIds` incluyen los productos inactivos, que `/store/products/{id}` responde con 404. Lee `ctv-tbl-collections-read-<env>`, que llena `event-rule-collections` (`lambda-event-rule-v1`); el ítem guardado está en `test/data/store-collections.reader.test.ts`, igual que en el contrato de ese repo. La ruta y su permiso de invocación están en `ctv-infrastructure-api-01`, no aquí.

## Estructura

```
src/
├── functions/<verbo>-<recurso>/      1 carpeta = 1 Lambda (index.ts → export { handler }, handler.ts, schema.ts)
├── data/
│   ├── collections.table.ts           FORMATO DE LA TABLA
│   ├── collections.repository.ts      interface CollectionsRepository + DynamoDB (collectionsRepo)
│   ├── products.table.ts              COPIA de solo lectura del formato de products-write
│   ├── products.reader.ts             productos del tenant (productsReader)
│   ├── categories.table.ts            COPIA de solo lectura del formato de categories-write
│   ├── categories.reader.ts           categorías del tenant (categoriesReader)
│   └── collection-events.publisher.ts EventBridge (source ctv.collections)
├── models/                            tipos sin lógica (collection, product, category, collection-event)
└── shared/                            config, respuestas/errores HTTP, auth, validación, cambios con reintento
```

- Una función no importa de otra; lo que usan 2 o más va a `shared/`.
- Las funciones no usan el SDK de AWS: todo pasa por `data/`.

## Diseño

- **Tabla** `ctv-tbl-collections-write-<env>` (`tenantId` + `sk`): `COLLECTION#<uuid>` es la colección con **sus productos en el mismo ítem** (`products: [{ productId, addedAt }]`). Cada cambio es una sola escritura atómica y el stream publica la foto completa: así la lectura pública no depende del orden de eventos sueltos (`products.added`/`removed` de Nest). Borrado lógico con `deletedAt`. `test/data/collections.table.test.ts` fija el ítem.
- **Concurrencia** (`shared/collection-changes.ts`): leer, cambiar y guardar solo si `updatedAt` sigue igual (o sigue sin existir); si otro la cambió, vuelve a leer y reintenta (hasta 3 veces). Cada versión tiene un `updatedAt` mayor que la anterior (`shared/clock.ts`).
- **Lecturas de otros módulos** (decisión de la fase 4), en solo lectura y con datos al día: los productos de `ctv-tbl-products-write-<env>` (dueño `lambda-products-v1`; validar los que se agregan, contar, fotos de portada) y las categorías de `ctv-tbl-categories-write-<env>` (dueño `lambda-categories-v1`; `category` de cada producto). Si cambia ese formato, se actualiza la copia en `data/`.
- **Productos borrados**: la colección los ignora al responder (conteo, fotos, listado) aunque sigan en el ítem; además `event-product-deleted` los saca. Los inactivos sí cuentan, como en Nest.
- **Portada**: la sube la app con `lambda-storage-v1` a `<tenantId>/collections/<collectionId>/`; `coverImageUrl` = CloudFront + key.
- **Eventos**: `collection.created` / `collection.updated` traen la foto `{ collectionId, tenantId, name, coverImageKey, coverImageUrl, productIds (último agregado primero), createdAt, updatedAt }`; `collection.deleted` trae `{ collectionId, tenantId, deletedAt }`. Lo consume `event-rule-collections` (lambda-event-rule-v1), que guarda la foto si es más nueva. No cambiar el contrato sin actualizar al consumidor.
- **Auth**: `shared/authenticated-user.ts` lee `{ sub, userId, tenantId }` del authorizer; solo en local (`IS_OFFLINE`) valida el token con `local-token.verifier.ts`.

## Comandos

`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` (a `.build/<función>/`) y `npm run package` (`<función>.zip`). `npm run dev`: serverless-offline en el puerto 3012 contra las tablas de dev.

`npm run backfill -- --stage dev [--apply]`: carga inicial Postgres → tabla (mismos UUID, también las borradas con `deletedAt`, solo los productos que siguen activos, `addedAt` = cuando se agregaron). No pisa ítems existentes. Ejecutarla **después** de la de `lambda-products-v1` y de desplegar `stream-collections` y el consumidor que escribe `collections-read` (el stream empieza en `LATEST`).

Tests: uno por función en `test/functions/<función>/` con los repositorios y lectores reemplazados por mocks (`test/support/mocks.ts`). `test/data/` es el único que mira el formato de DynamoDB.

## Infraestructura

- **Una carpeta por Lambda** en `terraform/<función>/`, con el módulo compartido `sass-ecommerce/ctv-infraestructura-aws/modules/lambda` (en CI el workflow reescribe el `source` a la rama del ambiente). `terraform/main.tf` las instancia.
- Nombres: `ctv-lambda-<función>-<env>-01`. Handler `index.handler`.
- **Rol IAM compartido** `ctv-lambda-role-<env>`; sus permisos (tablas, stream, cola, bus) se definen en `ctv-infraestructura-aws/infra/main.tf`.
- Las rutas `/admin/collections` están en la API única, `ctv-infrastructure-api-01` (`terraform/openapi/admin/collections.yaml`): authorizer, contrato y permiso de invocación. Orden de despliegue: primero la Lambda, después su ruta.
- `stream-collections`: event source mapping del stream (SSM `dynamodb/collections-write-stream-arn`), filtro `sk` con prefijo `COLLECTION#`, lotes de 10, `ReportBatchItemFailures`, bisect, 10 reintentos o 1 hora, y cola de fallidos `ctv-sqs-collections-stream-dlq-<env>` (SSM `sqs/collections-stream-dlq-arn`).
- `event-product-deleted`: target de la regla `ctv-rule-collections-product-deleted-<env>` (la regla está en `ctv-infraestructura-aws`; su ARN en SSM `eventbridge/rule-collections-product-deleted-arn`).
- State: `ctv-terraform-state-<env>`, key `lambdas/collections/<env>/terraform.tfstate`. `develop` → dev, `staging` → staging, `main` → prod.
