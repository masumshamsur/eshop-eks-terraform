# Phase 10. Lets GitHub Actions deploy WITHOUT any stored AWS keys (OIDC):
# GitHub signs a short-lived token for each workflow run, AWS checks it against the trust
# policy below and gives back temporary credentials.
#
# Nothing in this file is created until you set github_repo in terraform.tfvars.
locals {
  cicd_enabled = var.github_repo != ""
  repo_owner   = split("/", var.github_repo)[0]
  repo_name    = local.cicd_enabled ? split("/", var.github_repo)[1] : ""

  github_oidc_arn = !local.cicd_enabled ? "" : (
    var.create_github_oidc_provider
    ? aws_iam_openid_connect_provider.github[0].arn
    : data.aws_iam_openid_connect_provider.github[0].arn
  )
}

resource "aws_iam_openid_connect_provider" "github" {
  count          = local.cicd_enabled && var.create_github_oidc_provider ? 1 : 0
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_openid_connect_provider" "github" {
  count = local.cicd_enabled && !var.create_github_oidc_provider ? 1 : 0
  url   = "https://token.actions.githubusercontent.com"
}

# WHO: only workflow runs on the main branch of YOUR repository.
data "aws_iam_policy_document" "github_trust" {
  count = local.cicd_enabled ? 1 : 0

  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [local.github_oidc_arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values = [
        # Repositories created before July 15, 2026
        "repo:${var.github_repo}:ref:refs/heads/main",
        # Newer repositories: GitHub adds numeric IDs, like repo:me@123/eshop@456:ref:...
        "repo:${local.repo_owner}@*/${local.repo_name}@*:ref:refs/heads/main",
      ]
    }
  }
}

resource "aws_iam_role" "github_deploy" {
  count              = local.cicd_enabled ? 1 : 0
  name               = "${var.cluster_name}-github-deploy"
  assume_role_policy = data.aws_iam_policy_document.github_trust[0].json
}

# WHAT (in AWS): push images to our two repositories, and look up the cluster address.
data "aws_iam_policy_document" "github_deploy" {
  count = local.cicd_enabled ? 1 : 0

  statement {
    sid       = "EcrLogin"
    actions   = ["ecr:GetAuthorizationToken"] # AWS only allows "*" for this action
    resources = ["*"]
  }

  statement {
    sid = "PushImages"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:DescribeImages",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = [for repo in aws_ecr_repository.this : repo.arn]
  }

  statement {
    sid       = "FindTheCluster"
    actions   = ["eks:DescribeCluster"]
    resources = [aws_eks_cluster.this.arn]
  }
}

resource "aws_iam_role_policy" "github_deploy" {
  count  = local.cicd_enabled ? 1 : 0
  name   = "deploy"
  role   = aws_iam_role.github_deploy[0].id
  policy = data.aws_iam_policy_document.github_deploy[0].json
}

# WHAT (in Kubernetes): the role joins the Kubernetes group "eshop-deployers".
# kubernetes/rbac-deployer.yaml says what that group may do: update Deployments in the
# eshop namespace, and nothing else.
resource "aws_eks_access_entry" "github_deploy" {
  count             = local.cicd_enabled ? 1 : 0
  cluster_name      = aws_eks_cluster.this.name
  principal_arn     = aws_iam_role.github_deploy[0].arn
  kubernetes_groups = ["eshop-deployers"]
}
