# The VPC: your own private network inside AWS.
resource "aws_vpc" "this" {
  cidr_block = var.vpc_cidr

  # Both are needed by EKS (nodes find the cluster by name) and RDS (it gives you a DNS name).
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "${local.name}-vpc" }
}
