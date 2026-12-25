# The worker nodes: normal EC2 instances that run your pods.
# "Managed" means EKS creates them, joins them to the cluster and replaces them on upgrades.
resource "aws_eks_node_group" "this" {
  cluster_name    = aws_eks_cluster.this.name
  node_group_name = "${local.name}-nodes"
  node_role_arn   = aws_iam_role.node.arn
  subnet_ids      = aws_subnet.private_app[*].id # private: no public IPs, no SSH

  ami_type       = "AL2023_x86_64_STANDARD"
  instance_types = [var.node_instance_type]

  scaling_config {
    desired_size = var.node_desired
    min_size     = var.node_min
    max_size     = var.node_max
  }

  update_config {
    max_unavailable = 1 # replace one node at a time
  }

  depends_on = [
    aws_iam_role_policy_attachment.node,
    aws_route.private_app_nat, # nodes need outbound internet to join and pull images
    aws_route_table_association.private_app,
  ]
}
