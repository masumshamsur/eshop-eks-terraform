# Terraform: the AWS infrastructure

One file per topic. Read them in this order:

| File | Creates | Phase |
|---|---|---|
| `bootstrap/` | the S3 bucket for the state, once | 1 |
| `versions.tf`, `providers.tf`, `variables.tf`, `locals.tf` | settings only | 1 |
| `vpc.tf`, `subnets.tf` | network, 6 subnets | 1 |
| `internet-gateway.tf`, `nat-gateway.tf`, `route-tables.tf` | ways in and out | 1 |
| `iam.tf` | roles for the cluster, the nodes and the load balancer controller | 2 |
| `eks.tf`, `node-groups.tf` | cluster, add-ons, worker nodes | 2 |
| `ecr.tf` | 2 image repositories | 5 |
| `rds.tf`, `security-groups.tf`, `secrets-manager.tf` | database, its firewall, permission to read its password | 6 |
| `github-actions.tf` | GitHub role (push images), only when `github_repo` is set | 10 |
| `monitoring.tf` | agents, alarms, dashboard, only when `enable_monitoring = true` | 11 |
| `cloudfront.tf`, `cognito.tf` | HTTPS address and customer accounts, only when `alb_dns_name` is set | 12 |
| `outputs.tf` | values for the scripts and for you | |

Not here: the load balancer. The AWS Load Balancer Controller makes it from `gitops/eshop/templates/ingress.yaml`.

## Commands

| Command | What it does |
|---|---|
| `terraform init` | download the provider (first time) |
| `terraform fmt` | format the files |
| `terraform validate` | check the code, without AWS |
| `terraform plan` | show what would change. Changes nothing |
| `terraform apply` | make the changes, after you type `yes` |
| `terraform output` | show the outputs again |
| `terraform destroy` | delete everything. **Delete the Argo CD Application first** |

## State
Terraform remembers what it made in the state. It is in S3, with a lock: [Phase 1](../docs/01-network.md). State and `backend.tf` are never committed. `.terraform.lock.hcl` is: it pins the provider version.
