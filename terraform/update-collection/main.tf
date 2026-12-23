# PATCH /collections/*: nombre y/o portada

locals {
  function_name                    = "${var.project}-lambda-update-collection-${var.stage}-01"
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
  filename           = "${path.module}/../../update-collection.zip"
  source_code_hash   = filebase64sha256("${path.module}/../../update-collection.zip")
  memory_size        = 256
  timeout            = 10
  log_retention_days = 7

  environment_variables = {
    STAGE                            = var.stage
    REGION                           = var.aws_region
    DYNAMODB_TABLE_COLLECTIONS_WRITE = local.dynamodb_table_collections_write
    DYNAMODB_TABLE_PRODUCTS_WRITE    = local.dynamodb_table_products_write
    CLOUDFRONT_DOMAIN                = var.cloudfront_domain
  }

  # Solo su método y su ruta de la API pueden invocarla.
  permissions = {
    allow_api_gateway = {
      action     = "lambda:InvokeFunction"
      principal  = "apigateway.amazonaws.com"
      source_arn = "${var.api_execution_arn}/*/PATCH/collections/*"
    }
  }

  tags = var.tags
}
