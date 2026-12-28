# Values used in many files, written down once.
locals {
  name = "eshop" # prefix for AWS resource names

  # The Kubernetes namespace of the app. Must match gitops/eshop/templates/namespace.yaml.
  app_namespace = "eshop"

  tags = {
    Project     = "eShop"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}
