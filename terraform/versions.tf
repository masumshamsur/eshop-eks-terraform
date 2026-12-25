# Which Terraform and provider versions this project works with.
# The exact provider version is pinned in .terraform.lock.hcl (commit that file).
terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}
