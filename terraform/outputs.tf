output "region" {
  value = var.region
}

output "vpc_id" {
  value = aws_vpc.this.id
}

output "public_subnets" {
  value = aws_subnet.public[*].id
}

output "private_app_subnets" {
  value = aws_subnet.private_app[*].id
}

output "private_db_subnets" {
  value = aws_subnet.private_db[*].id
}

output "cluster_name" {
  value = aws_eks_cluster.this.name
}

output "kubeconfig_command" {
  description = "Run this once to connect kubectl to the cluster"
  value       = "aws eks update-kubeconfig --region ${var.region} --name ${aws_eks_cluster.this.name}"
}

output "ecr_registry" {
  description = "Address of your ECR registry (without a repository name)"
  value       = split("/", aws_ecr_repository.this["eshop-backend"].repository_url)[0]
}

output "db_host" {
  value = aws_db_instance.this.address
}

output "db_secret_arn" {
  description = "Name of the secret, not its value"
  value       = aws_db_instance.this.master_user_secret[0].secret_arn
}

output "github_deploy_role_arn" {
  description = "GitHub repository secret AWS_ROLE_ARN (Phase 10)"
  value       = one(aws_iam_role.github_deploy[*].arn)
}

output "github_repo" {
  description = "Argo CD reads this repository"
  value       = var.github_repo
}

output "shop_url" {
  description = "The HTTPS address of the shop (Phase 12)"
  value       = local.login_enabled ? "https://${aws_cloudfront_distribution.shop[0].domain_name}" : null
}

output "cognito_user_pool_id" {
  value = one(aws_cognito_user_pool.customers[*].id)
}

output "cognito_client_id" {
  description = "Public: every browser sees it. There is no client secret."
  value       = one(aws_cognito_user_pool_client.shop[*].id)
}

output "cognito_domain" {
  description = "Address of the login page"
  value       = local.login_enabled ? "${aws_cognito_user_pool_domain.shop[0].domain}.auth.${var.region}.amazoncognito.com" : null
}
