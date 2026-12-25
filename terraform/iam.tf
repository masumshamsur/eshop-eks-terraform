# IAM roles for the platform. A role has two parts:
#   trust policy       WHO may use the role
#   permission policy  WHAT the role may do
#
#   cluster role        used by the EKS service itself
#   node role           used by the worker nodes: join the cluster, pull images from ECR
#   lb-controller role  used by the Load Balancer Controller pods: create the ALB
#
# Two more roles live next to what they are for: secrets-manager.tf and github-actions.tf.

# ---------- Cluster role ----------
data "aws_iam_policy_document" "eks_trust" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]
    principals {
      type        = "Service"
      identifiers = ["eks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "cluster" {
  name               = "${var.cluster_name}-cluster"
  assume_role_policy = data.aws_iam_policy_document.eks_trust.json
}

resource "aws_iam_role_policy_attachment" "cluster" {
  role       = aws_iam_role.cluster.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
}

# ---------- Node role ----------
data "aws_iam_policy_document" "ec2_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "node" {
  name               = "${var.cluster_name}-node"
  assume_role_policy = data.aws_iam_policy_document.ec2_trust.json
}

resource "aws_iam_role_policy_attachment" "node" {
  for_each = toset([
    "AmazonEKSWorkerNodePolicy",          # join the cluster
    "AmazonEC2ContainerRegistryPullOnly", # pull images from ECR, no push
    "AmazonEKS_CNI_Policy",               # give every pod an IP address from the VPC
  ])

  role       = aws_iam_role.node.name
  policy_arn = "arn:aws:iam::aws:policy/${each.value}"
}

# ---------- Roles for pods: EKS Pod Identity ----------
# Pod Identity means: "pods that use ServiceAccount X in namespace Y get IAM role Z".
# This one trust policy works for every pod role. (IRSA, the older way, needs an OIDC
# provider per cluster and an annotation on the ServiceAccount.)
data "aws_iam_policy_document" "pod_identity_trust" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]
    principals {
      type        = "Service"
      identifiers = ["pods.eks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lb_controller" {
  name               = "${var.cluster_name}-lb-controller"
  assume_role_policy = data.aws_iam_policy_document.pod_identity_trust.json
}

# The official policy, copied unchanged from the controller's v3.8.0 release. It is long
# because the controller creates load balancers, target groups, listeners and rules.
# Upgrading the Helm chart? Replace this file with the one from the same release.
resource "aws_iam_policy" "lb_controller" {
  name   = "${var.cluster_name}-lb-controller"
  policy = file("${path.module}/policies/lb-controller-v3.8.0.json")
}

resource "aws_iam_role_policy_attachment" "lb_controller" {
  role       = aws_iam_role.lb_controller.name
  policy_arn = aws_iam_policy.lb_controller.arn
}

resource "aws_eks_pod_identity_association" "lb_controller" {
  cluster_name    = aws_eks_cluster.this.name
  namespace       = "kube-system"
  service_account = "aws-load-balancer-controller" # same name as in helm/aws-load-balancer-controller/values.yaml
  role_arn        = aws_iam_role.lb_controller.arn
}
