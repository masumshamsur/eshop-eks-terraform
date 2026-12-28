# Phase 1, first step: creates the S3 bucket for the Terraform state. Run it once.
#
# Why a folder of its own? Terraform can't keep its state in a bucket that does not exist yet.
# So this small part keeps its own state on your laptop, and everything else uses the bucket.
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}

data "aws_caller_identity" "current" {}

resource "aws_s3_bucket" "tfstate" {
  bucket = "eshop-tfstate-${data.aws_caller_identity.current.account_id}"

  # The bucket must outlive everything else: "terraform destroy" refuses to delete it.
  lifecycle {
    prevent_destroy = true
  }
}

# Keeps old versions of the state, so a bad change can be undone.
resource "aws_s3_bucket_versioning" "tfstate" {
  bucket = aws_s3_bucket.tfstate.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_public_access_block" "tfstate" {
  bucket                  = aws_s3_bucket.tfstate.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "state_bucket_name" {
  value = aws_s3_bucket.tfstate.bucket
}
