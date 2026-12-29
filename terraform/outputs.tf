output "lambda_names" {
  description = "Lambdas del repositorio"
  value = [
    module.create_collection.lambda_name,
    module.list_collections.lambda_name,
    module.delete_collections.lambda_name,
    module.get_collection.lambda_name,
    module.update_collection.lambda_name,
    module.list_collection_products.lambda_name,
    module.add_collection_products.lambda_name,
    module.remove_collection_products.lambda_name,
    module.stream_collections.lambda_name,
    module.event_product_deleted.lambda_name,
    module.list_store_collections.lambda_name,
    module.get_store_collection.lambda_name,
  ]
}
