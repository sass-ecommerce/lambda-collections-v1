# product.deleted (regla ctv-rule-collections-product-deleted-<env>, definida en
# ctv-infraestructura-aws) → saca el producto de las colecciones del tenant.

data "aws_ssm_parameter" "rule_arn" {
  name = "/${var.stage}/${var.project}/eventbridge/rule-collections-product-deleted-arn"
}

locals {
  function_name                    = "${var.project}-lambda-event-product-deleted-${var.stage}-01"
  rule_name                        = "${var.project}-rule-collections-product-deleted-${var.stage}"
  event_bus_name                   = "${var.project}-event-bus-${var.stage}"
  dynamodb_table_collections_write = "${var.project}-tbl-collections-write-${var.stage}"
}

module "lambda" {
  source = "sass-ecommerce/ctv-infraestructura-aws/modules/lambda"

  function_name      = local.function_name
  runtime            = "nodejs24.x"
  handler            = "index.handler"
  role_arn           = var.role_arn
  filename           = "${path.module}/../../event-product-deleted.zip"
  source_code_hash   = filebase64sha256("${path.module}/../../event-product-deleted.zip")
  memory_size        = 256
  timeout            = 30
  log_retention_days = 14

  environment_variables = {
    STAGE                            = var.stage
    REGION                           = var.aws_region
    DYNAMODB_TABLE_COLLECTIONS_WRITE = local.dynamodb_table_collections_write
  }

  permissions = {
    allow_eventbridge = {
      action     = "lambda:InvokeFunction"
      principal  = "events.amazonaws.com"
      source_arn = data.aws_ssm_parameter.rule_arn.value
    }
  }

  tags = var.tags
}

# EventBridge invoca en forma asíncrona: si la Lambda falla, reintenta (hasta
# 185 veces en 24 horas por defecto).
resource "aws_cloudwatch_event_target" "this" {
  rule           = local.rule_name
  event_bus_name = local.event_bus_name
  arn            = module.lambda.function_arn
}
