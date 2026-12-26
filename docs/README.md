# eShop build guide

You build this project yourself, one phase at a time. Each guide tells you **what** you build, **which files** to read, the **exact commands**, and **how to check** that it worked.

![Architecture](diagrams/main-architecture.svg)

## How each guide is laid out

| Section | What it gives you |
|---|---|
| 🎯 **Goal** | What exists at the end of the phase |
| 📂 **Read first** | The files to open before you run anything |
| 🛠 **Build** | Numbered steps and commands |
| ✅ **Verify** | How to prove that it works |
| 🧠 **Check yourself** | Questions an interviewer could ask. Answer them out loud. |
| 💰 **Cost** | What starts billing |

## Roadmap

| # | Guide | You learn | AWS cost |
|---|---|---|---|
| 0 | [Prerequisites](00-prerequisites.md) | Tools, AWS login, budget alert | none |
| 1 | [Network](01-network.md) | Terraform, state in S3, VPC, subnets, NAT, route tables | starts |
| 2 | [EKS cluster](02-eks-cluster.md) | Control plane, nodes, IAM roles, kubectl | biggest part |
| 3 | [Application](03-application.md) | React frontend, Node.js API, tests | none (local) |
| 4 | [Docker Compose](04-docker-compose.md) | Dockerfiles, the whole app on your laptop | none (local) |
| 5 | [ECR](05-ecr.md) | Private image registry, tags, push | almost none |
| 6 | [RDS and secrets](06-rds-secrets.md) | PostgreSQL, Secrets Manager, External Secrets | small |
| 7 | [Kubernetes](07-kubernetes.md) | Deployments, Services, probes, ConfigMap, a Helm chart | none extra |
| 8 | [Load Balancer Controller](08-load-balancer-controller.md) | Helm, Pod Identity | none extra |
| 9 | [Ingress and ALB](09-ingress.md) | Routing rules, target groups. **The shop is online.** | small |
| 10 | [CI/CD](10-cicd.md) | GitHub Actions, OIDC, GitOps with Argo CD | none extra |
| 11 | [Monitoring](11-monitoring.md) | CloudWatch logs, metrics, alarms | small |
| 12 | [Customer login](12-login.md) | Cognito, tokens, HTTPS with CloudFront | normally none |
| 13 | [Test and tear down](13-test-and-teardown.md) | Self-healing, rollback, safe cleanup | **stops** |

> **💡 Save money: do phases 0, 3 and 4 first.** They run only on your laptop. Then plan one or two free days for phases 1, 2 and 5–13, because the cluster costs about **$7 per day** while it exists.

**Look things up:** [All diagrams by phase](diagrams/README.md) · [Architecture diagrams](architecture.md) · [Troubleshooting](troubleshooting.md)

## Three tools, three jobs

| Tool | Builds | Folder |
|---|---|---|
| **Terraform** | AWS resources: VPC, EKS, RDS, ECR, IAM | `terraform/` |
| **Helm** | Ready-made programs inside the cluster: the two controllers and Argo CD | `helm/` |
| **Argo CD** | Your app inside the cluster: Deployments, Services, Ingress. Before Phase 10, you do this yourself with `kubectl` | `gitops/` |

## Progress checklist

- [ ] Phase 0: `aws sts get-caller-identity` works, budget alert is set
- [ ] Phase 1: the state is in S3, the VPC resource map shows 6 subnets
- [ ] Phase 2: `kubectl get nodes` shows 2 nodes, `Ready`
- [ ] Phase 3: all tests pass
- [ ] Phase 4: you placed an order on http://localhost:8080
- [ ] Phase 5: both images are in ECR with tag `v1`
- [ ] Phase 6: RDS is `available`, the External Secrets pods are `Running`
- [ ] Phase 7: 3 backend and 2 frontend pods are `Running`
- [ ] Phase 8: the controller Deployment shows `2/2`
- [ ] Phase 9: the shop opens on the ALB address
- [ ] Phase 10: a `git push` changed the live shop, and Argo CD says `Synced`
- [ ] Phase 11: the dashboard shows your traffic
- [ ] Phase 12: you ordered with your own account
- [ ] Phase 13: everything is destroyed, nothing is billing

## Ground rules

1. **Read the plan before you type `yes`.** What will be created, changed, destroyed?
2. **Delete the Argo CD Application before `terraform destroy`.** Terraform does not know the ALB ([why](13-test-and-teardown.md#4-tear-down)).
3. **When something breaks**, start with `kubectl describe` and [troubleshooting.md](troubleshooting.md).
4. **Write down what surprised you.** That is what you will remember.

Commands start in the project folder `eshop-eks-terraform/`, unless the guide says otherwise.
