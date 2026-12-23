# lambda-collections-v1

Colecciones de la tienda (app de vendedores) en AWS Lambda + API Gateway + DynamoDB. Reemplaza el módulo `collections` del backend Nest.

- Una Lambda por endpoint (`src/functions/`), con Terraform por función (`terraform/`).
- Escritura en `ctv-tbl-collections-write-<env>`; el stream publica `collection.*` en EventBridge para la tienda pública y `product.deleted` saca el producto de sus colecciones.
- `npm ci && npm test` para correr los tests; `npm run dev` para levantarlo en local.

Detalle del diseño y de la infraestructura: [CLAUDE.md](CLAUDE.md).
