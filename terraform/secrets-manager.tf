# How the backend gets the database password:
#
#   RDS --creates--> secret in AWS Secrets Manager
#                       |  External Secrets Operator reads it, with the IAM role below
#                       v
#                    Kubernetes Secret "eshop-db"   (gitops/eshop/templates/external-secret.yaml)
#                       |  the backend Deployment turns it into environment variables
#                       v
#                    DB_USER / DB_PASSWORD inside the pod
#
# The secret itself is made by RDS (manage_master_user_password in rds.tf).
# This file only gives the operator permission to read that ONE secret.

resource "aws_iam_role" "external_secrets" {
  name               = "${var.cluster_name}-external-secrets"
  assume_role_policy = data.aws_iam_policy_document.pod_identity_trust.json
}

data "aws_iam_policy_document" "external_secrets" {
  statement {
    actions   = ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"]
    resources = [aws_db_instance.this.master_user_secret[0].secret_arn]
  }
}

resource "aws_iam_role_policy" "external_secrets" {
  name   = "read-db-secret"
  role   = aws_iam_role.external_secrets.id
  policy = data.aws_iam_policy_document.external_secrets.json
}

resource "aws_eks_pod_identity_association" "external_secrets" {
  cluster_name    = aws_eks_cluster.this.name
  namespace       = "external-secrets"
  service_account = "external-secrets"
  role_arn        = aws_iam_role.external_secrets.arn
}
