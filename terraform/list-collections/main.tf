# GET /collections: colecciones del tenant con conteo y fotos

locals {
  function_name                    = "${var.project}-lambda-list-collections-${var.stage}-01"
  dynamodb_table_collections_write = "${var.project}-tbl-collections-write-${var.stage}"
  # De lambda-products-v1: solo lectura.
  dynamodb_table_products_write = "${var.project}-tbl-products-write-${var.stage}"
}

module "lambda" {
  source = "sass-ecommerce/ctv-infraestructura-aws/modules/lambda"

  function_name      = local.function_name
  runtime            = "nodejs24.x"
  handler            = "index.handler"
  role_arn           = var.role_arn
  filename           = "${path.module}/../../list-collections.zip"
  source_code_hash   = filebase64sha256("${path.module}/../../list-collections.zip")
  memory_size        = 256
  timeout            = 10
  log_retention_days = 7

  environment_variables = {
    STAGE                            = var.stage
    REGION                           = var.aws_region
    DYNAMODB_TABLE_COLLECTIONS_WRITE = local.dynamodb_table_collections_write
    DYNAMODB_TABLE_PRODUCTS_WRITE    = local.dynamodb_table_products_write
  }

  # Solo su método y su ruta de la API pueden invocarla.
  permissions = {
    allow_api_gateway = {
      action     = "lambda:InvokeFunction"
      principal  = "apigateway.amazonaws.com"
      source_arn = "${var.api_execution_arn}/*/GET/collections"
    }
  }

  tags = var.tags
}
