# eShop: 3-Tier Application on Amazon EKS with Terraform

[![CI](https://github.com/masumshamsur/eshop-eks-terraform/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/masumshamsur/eshop-eks-terraform/actions/workflows/ci.yml)

**A small online shop: React frontend, Node.js API and PostgreSQL. It runs as Kubernetes pods on Amazon EKS, the infrastructure is written in Terraform, GitHub Actions builds every release, and Argo CD deploys it.**

![The eShop home page](docs/images/shop-home.png)

I built this project to learn how the pieces of a cloud platform fit together. I deployed it to AWS, tested it, and deleted it again to save cost, so there is no live link. You can run the [whole shop on your laptop](#run-it-on-your-laptop) with one command.

| Version | What |
|---|---|
| [**v1.0**](https://github.com/masumshamsur/eshop-eks-terraform/tree/v1.0) | Terraform, EKS, Helm, RDS, GitHub Actions with OIDC, CloudWatch. Deployed and tested on AWS |
| **Version 2** (this code) | adds GitOps with Argo CD, customer login with Amazon Cognito, HTTPS with CloudFront, and Terraform state in S3. Deployed and tested on AWS |

## Results

Measured on AWS:

| What | Result |
|---|---|
| **Infrastructure as code** | 70 AWS resources, all created with Terraform. The state is in S3, with locking |
| **Automatic deployment** | about 2 minutes from `git push` until Argo CD updated the cluster, all checks included |
| **Self-healing** | I scaled a Deployment by hand: Argo CD changed it back within seconds. I also deleted a running backend pod under traffic, and every request still returned `200` |
| **Safe releases** | I released an image that does not exist: the old pods kept running, and one `git revert` rolled it back |
| **Protected orders** | without a login, or with a false token, the API answers `401` |
| **Image security** | known problems found by the ECR scan: 55 before, 0 after updating the base images |
| **No stored AWS keys** | GitHub logs in with short-lived OIDC credentials, and has no access to the cluster |

## Architecture

![Architecture](docs/diagrams/main-architecture.svg)

[More diagrams](docs/diagrams/README.md): network, IAM roles, security groups, secrets, CI/CD, and what each `terraform apply` creates.

## Screenshots

**GitOps:** Argo CD shows everything it manages, after a release made by GitHub Actions. [How to read it](docs/10-cicd.md#how-to-read-the-argo-cd-tree).

![The shop in Argo CD, healthy and synced](docs/images/argocd-tree.png)

**A bad release:** the two new pods (broken hearts) cannot find their image. The five old pods keep the shop online.

![A bad release in Argo CD](docs/images/argocd-bad-release.png)

**An order,** after logging in with Amazon Cognito. It is saved in PostgreSQL, and the backend calculates the total, never the browser.

![Order confirmation](docs/images/shop-order.png)

**Monitoring:** requests, response time, pods and nodes in CloudWatch. The two peaks are my test traffic.

![CloudWatch dashboard](docs/images/cloudwatch-dashboard.png)

## Find your way

| I want to... | Go to |
|---|---|
| **Build it myself, step by step** | [docs/README.md](docs/README.md) |
| **See it running in 2 minutes** (only Docker needed) | `docker compose up --build`, then http://localhost:8080 |
| Understand Ingress and the load balancer | [docs/09-ingress.md](docs/09-ingress.md) |
| See more diagrams (Mermaid) | [docs/architecture.md](docs/architecture.md) |
| Fix a problem | [docs/troubleshooting.md](docs/troubleshooting.md) |

## The three tiers

| Tier | What | Runs on | Who can reach it |
|---|---|---|---|
| **1. Frontend** | React, served by NGINX | 2 pods | the internet, through the ALB |
| **2. Backend** | Node.js + Express API | 3 pods | the internet, through the ALB, only `/api`. Orders need a login |
| **3. Database** | PostgreSQL | Amazon RDS, private subnets | only the EKS nodes |

CloudFront gives the shop its HTTPS address. Behind it stands one Application Load Balancer: `/api/*` goes to the backend, everything else to the frontend.

## Technology

| Area | Used here |
|---|---|
| Infrastructure | Terraform, VPC, EKS 1.36, managed node group (2 × t3.medium), RDS, ECR |
| Kubernetes | Deployments, Services, Ingress, probes, Helm |
| In the cluster | Argo CD, AWS Load Balancer Controller, External Secrets Operator |
| App | React 19, Vite, TypeScript, Express 5, PostgreSQL 17 |
| Login | Amazon Cognito (OAuth 2.0 with PKCE), CloudFront for HTTPS |
| Delivery | Docker, GitHub Actions with OIDC (no stored AWS keys), GitOps with Argo CD |
| Monitoring | CloudWatch Container Insights, logs, alarms, dashboard |

## Folders

```
eshop-eks-terraform/
├── app/
│   ├── frontend/        React app + NGINX + Dockerfile
│   └── backend/         Express API, migrations, seed data, tests + Dockerfile
├── terraform/           AWS infrastructure, one file per topic
├── gitops/              Deployments, Services, Ingress, ... as a Helm chart. Argo CD follows it
├── helm/                Settings for the two controllers and Argo CD
├── scripts/             push-images, render-k8s, smoke-test
├── .github/workflows/   ci.yml (checks), deploy.yml (release)
├── docs/                Step-by-step guide, diagrams, troubleshooting
└── docker-compose.yml   The whole shop on your laptop
```

## Prerequisites
AWS CLI, Terraform ≥ 1.10, kubectl 1.35–1.37, Helm, Docker, Node.js 24, and an AWS account where you are admin. Details: [Phase 0](docs/00-prerequisites.md).

## Run it on your laptop

```bash
docker compose up --build
```

```bash
./scripts/smoke-test.sh http://localhost:8080
```

```bash
docker compose down
```

## Run it on AWS: the short version

> ⚠️ This creates resources that cost about **$7 per day**. Do the [guide](docs/README.md) the first time: it explains every step.

**1. Infrastructure** ([phases 1, 2, 5, 6](docs/01-network.md)), about 25 minutes. **First create the state bucket:** [Phase 1, step 2](docs/01-network.md#2-a-safe-place-for-the-state).

```bash
cd terraform && cp terraform.tfvars.example terraform.tfvars && terraform init
```

```bash
terraform plan
```

```bash
terraform apply
```

```bash
aws eks update-kubeconfig --region us-east-1 --name eshop-eks && cd ..
```

**2. Images to ECR** ([phase 5](docs/05-ecr.md)):

```bash
./scripts/push-images.sh v1
```

**3. The two controllers, with Helm** ([phases 6](docs/06-rds-secrets.md) and [8](docs/08-load-balancer-controller.md)):

```bash
helm repo add external-secrets https://charts.external-secrets.io && helm repo add eks https://aws.github.io/eks-charts
```

```bash
helm upgrade --install external-secrets external-secrets/external-secrets --version 2.15.0 --namespace external-secrets --create-namespace --values helm/external-secrets/values.yaml --wait
```

```bash
helm upgrade --install aws-load-balancer-controller eks/aws-load-balancer-controller --version 3.8.0 --namespace kube-system --values helm/aws-load-balancer-controller/values.yaml --set vpcId="$(terraform -chdir=terraform output -raw vpc_id)" --wait
```

**4. The app and the Ingress** ([phases 7](docs/07-kubernetes.md) and [9](docs/09-ingress.md)):

```bash
./scripts/render-k8s.sh v1
```

```bash
kubectl apply -f rendered/eshop/templates/namespace.yaml && kubectl apply -f rendered/eshop/templates/
```

```bash
kubectl -n eshop get ingress eshop-ingress
```

Open the ADDRESS with `http://` in front. The load balancer needs a few minutes.

**5. Argo CD, monitoring and login:** [phase 10](docs/10-cicd.md), [phase 11](docs/11-monitoring.md) and [phase 12](docs/12-login.md).

## Cleanup

**Delete the Argo CD Application first.** The load balancer was made by Kubernetes, so Terraform cannot delete it. [Why, and how to check](docs/13-test-and-teardown.md#4-tear-down). (Did you stop before Phase 10? Then delete the Ingress: `kubectl -n eshop delete ingress eshop-ingress`.)

```bash
kubectl -n argocd delete application eshop
```

Wait until this prints nothing:

```bash
aws elbv2 describe-load-balancers --query "LoadBalancers[?LoadBalancerName=='eshop-alb'].LoadBalancerName" --output text
```

Then (this also deletes the database, all orders and all customer accounts):

```bash
terraform -chdir=terraform destroy
```

## Cost

Estimate for us-east-1, running all day:

| Item | Per day |
|---|---|
| EKS control plane | $2.40 |
| 2 × t3.medium nodes + disks | ~$2.10 |
| NAT Gateway | ~$1.10 |
| Load balancer | ~$0.60 |
| RDS db.t4g.micro + 20 GB | ~$0.45 |
| Public IPv4 addresses, ECR, secret, logs | ~$0.45 |
| **Total** | **≈ $7** |

Stopped for today? Tear it down and build it again tomorrow.

## Security, in short
- Nodes and database are in private subnets. The database accepts connections only from the EKS nodes, and they are encrypted.
- No passwords in code, YAML, Terraform state or GitHub. RDS creates the password and Secrets Manager stores it.
- Every job has its own small IAM role, with short-lived keys: nodes, load balancer controller, secrets operator, GitHub.
- GitHub can push images, but it has no access to the cluster.
- Cognito keeps the customer passwords. The backend checks every token, and customers see only their own orders.
- Containers do not run as root and cannot write to their own disk. Images are scanned in ECR.
- The backend checks all input and looks up all prices itself.

**Kept simple on purpose.** Change these before real use: HTTP between CloudFront and the load balancer, one NAT Gateway, one database without standby, the app uses the main database user, and the Kubernetes API can be reached from any IP (it still needs an AWS login).

## What I learned

- **Check the account limits first.** My worker nodes failed to start, because the AWS Free plan does not allow `t3.medium`. The error message named the reason, and one variable fixed it.
- **A working image is not always a safe image.** The first ECR scan found 6 critical problems in the frontend image. They came from the base image, not from my code, so I updated NGINX and Alpine and pushed a new tag.
- **A successful `terraform apply` is not the end.** Two dashboard panels stayed empty, because the search asked for the exact load balancer name. I only noticed by looking at the dashboard.
- **The order of deleting matters.** The load balancer is created by Kubernetes, not by Terraform. The Ingress must go first, while the controller is still there to clean up.
- **Logging in and being allowed are two steps.** Cognito says who the customer is, and the backend decides which orders this customer may see.
- **"Synced" does not mean "working".** Argo CD was synced with a broken release, because Git itself asked for the wrong image. I now look at both: synced and healthy.
- **Public registries have limits.** My first release failed with `429 Too Many Requests`, while downloading the NGINX image. I compared the image digests and switched to a registry that has the same image. The shop stayed online, because the new tag goes into Git only after both images are pushed.

## Ideas for later
- Your own domain, with HTTPS on the load balancer too (ACM + Route 53)
- Autoscaling of pods (HorizontalPodAutoscaler) and nodes (Karpenter)
