# Amazon ECR: your private Docker registry. One repository per image.
locals {
  images = toset(["eshop-frontend", "eshop-backend"])
}

resource "aws_ecr_repository" "this" {
  for_each = local.images
  name     = each.value

  # A tag can never be overwritten. So a tag always means exactly one version of the code.
  image_tag_mutability = "IMMUTABLE"

  image_scanning_configuration {
    scan_on_push = true # look for known vulnerabilities after every push
  }

  force_delete = true # lab only: "terraform destroy" also deletes the images
}

resource "aws_ecr_lifecycle_policy" "this" {
  for_each   = aws_ecr_repository.this
  repository = each.value.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last 10 images"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 10 }
      action       = { type = "expire" }
    }]
  })
}
