# The EKS control plane: the Kubernetes API server, scheduler and database (etcd).
# AWS runs it in AWS's own account, NOT in your subnets. It only places a few network
# interfaces in your private subnets, so it can talk to your nodes.

# Created here so we choose how long logs are kept (EKS would keep them forever).
resource "aws_cloudwatch_log_group" "cluster" {
  name              = "/aws/eks/${var.cluster_name}/cluster"
  retention_in_days = 7
}

resource "aws_eks_cluster" "this" {
  name     = var.cluster_name
  version  = var.kubernetes_version
  role_arn = aws_iam_role.cluster.arn

  vpc_config {
    subnet_ids              = aws_subnet.private_app[*].id
    endpoint_private_access = true # nodes talk to the API inside the VPC
    endpoint_public_access  = true # your laptop and GitHub Actions use this one
    public_access_cidrs     = var.allowed_api_cidrs
  }

  # Who may use kubectl is managed with "access entries". This line makes the person who
  # runs "terraform apply" (you) a cluster admin.
  access_config {
    authentication_mode                         = "API"
    bootstrap_cluster_creator_admin_permissions = true
  }

  enabled_cluster_log_types = ["audit", "authenticator"]

  # When this version leaves standard support, upgrade instead of silently paying the
  # extended support price (6x more per hour).
  upgrade_policy {
    support_type = "STANDARD"
  }

  depends_on = [
    aws_iam_role_policy_attachment.cluster,
    aws_cloudwatch_log_group.cluster,
  ]
}

# Small programs the cluster needs. AWS keeps them compatible with the Kubernetes version.
resource "aws_eks_addon" "this" {
  for_each = toset([
    "vpc-cni",                # gives every pod a real VPC IP address
    "kube-proxy",             # makes Kubernetes Services work on each node
    "coredns",                # DNS names inside the cluster
    "eks-pod-identity-agent", # temporary AWS keys for the controller, secrets operator and CloudWatch pods
  ])

  cluster_name                = aws_eks_cluster.this.name
  addon_name                  = each.value
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  depends_on = [aws_eks_node_group.this] # coredns needs a node to run on
}
