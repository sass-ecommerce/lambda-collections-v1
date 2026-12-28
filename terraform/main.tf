# Una carpeta por Lambda (igual que lambda-products-v1), cada una con el módulo
# compartido ctv-infraestructura-aws/modules/lambda y el rol compartido.
# Añadir un endpoint: carpeta en src/functions/ y en terraform/, su module aquí
# y su ruta en api-gateway.yaml.

module "create_collection" {
  source = "./create-collection"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "list_collections" {
  source = "./list-collections"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "delete_collections" {
  source = "./delete-collections"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "get_collection" {
  source = "./get-collection"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "update_collection" {
  source = "./update-collection"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  cloudfront_domain = data.aws_ssm_parameter.cdn_domain.value
  tags              = local.tags
}

module "list_collection_products" {
  source = "./list-collection-products"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "add_collection_products" {
  source = "./add-collection-products"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "remove_collection_products" {
  source = "./remove-collection-products"

  project           = local.project
  role_arn          = data.aws_ssm_parameter.lambda_role_arn.value
  stage             = local.stage
  aws_region        = var.aws_region
  api_execution_arn = aws_api_gateway_rest_api.this.execution_arn
  tags              = local.tags
}

module "stream_collections" {
  source = "./stream-collections"

  project    = local.project
  role_arn   = data.aws_ssm_parameter.lambda_role_arn.value
  stage      = local.stage
  aws_region = var.aws_region
  tags       = local.tags
}

module "event_product_deleted" {
  source = "./event-product-deleted"

  project    = local.project
  role_arn   = data.aws_ssm_parameter.lambda_role_arn.value
  stage      = local.stage
  aws_region = var.aws_region
  tags       = local.tags
}

module "list_store_collections" {
  source = "./list-store-collections"

  project    = local.project
  role_arn   = data.aws_ssm_parameter.lambda_role_arn.value
  stage      = local.stage
  aws_region = var.aws_region
  tags       = local.tags
}

module "get_store_collection" {
  source = "./get-store-collection"

  project    = local.project
  role_arn   = data.aws_ssm_parameter.lambda_role_arn.value
  stage      = local.stage
  aws_region = var.aws_region
  tags       = local.tags
}
