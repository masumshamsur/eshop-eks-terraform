# Security groups are firewalls. The chain in this project:
#
#   internet --80--> ALB --3000/8080--> pods --5432--> database
#
# Who creates which group:
#   ALB       the AWS Load Balancer Controller, when you apply the Ingress (Phase 9).
#             It also opens the node group below for the ALB.
#   nodes     EKS creates one "cluster security group" and puts it on every node.
#             Pods use their node's group.
#   database  Terraform, here.

resource "aws_security_group" "db" {
  name        = "${local.name}-db"
  description = "PostgreSQL from the EKS nodes and pods only"
  vpc_id      = aws_vpc.this.id
  tags        = { Name = "${local.name}-db-sg" }
  # No outbound rules on purpose: the database never starts a connection.
}

# "From" is another security group, not an IP range. Pods get new IPs all the time;
# the group stays the same.
resource "aws_vpc_security_group_ingress_rule" "db_from_eks" {
  security_group_id            = aws_security_group.db.id
  description                  = "PostgreSQL from EKS nodes and pods"
  referenced_security_group_id = aws_eks_cluster.this.vpc_config[0].cluster_security_group_id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
