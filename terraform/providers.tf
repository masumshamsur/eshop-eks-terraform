# No credentials here, ever. Terraform uses the login of your AWS CLI
# (check it with: aws sts get-caller-identity).
provider "aws" {
  region = var.region

  # Every AWS resource Terraform creates gets these tags automatically.
  default_tags {
    tags = local.tags
  }
}
