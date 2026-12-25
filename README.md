# eShop: 3-Tier Application on Amazon EKS with Terraform

**A small online shop: React frontend, Node.js API and PostgreSQL. It runs as Kubernetes pods on Amazon EKS, the infrastructure is written in Terraform, and GitHub Actions deploys it.**

This is a learning project. Every file is short and commented, and a [step-by-step guide](docs/README.md) takes you from an empty AWS account to a running shop, and back.

![Architecture](docs/diagrams/main-architecture.svg)

## Start here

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
| **2. Backend** | Node.js + Express API | 3 pods | the internet, through the ALB, only `/api` |
| **3. Database** | PostgreSQL | Amazon RDS, private subnets | only the EKS nodes |

One Application Load Balancer stands in front: `/api/*` goes to the backend, everything else to the frontend.

## Technology

| Area | Used here |
|---|---|
| Infrastructure | Terraform, VPC, EKS 1.36, managed node group (2 × t3.medium), RDS, ECR |
| Kubernetes | Deployments, Services, Ingress, probes, RBAC, Helm |
| In the cluster | AWS Load Balancer Controller, External Secrets Operator |
| App | React 19, Vite, TypeScript, Express 5, PostgreSQL 17 |
| Delivery | Docker, GitHub Actions with OIDC (no stored AWS keys) |
| Monitoring | CloudWatch Container Insights, logs, alarms, dashboard |

## Folders

```
eshop-eks-terraform/
├── app/
│   ├── frontend/        React app + NGINX + Dockerfile
│   └── backend/         Express API, migrations, seed data, tests + Dockerfile
├── terraform/           AWS infrastructure, one file per topic
├── kubernetes/          Deployments, Services, Ingress, ...
├── helm/                Settings for the two controllers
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

**1. Infrastructure** ([phases 1, 2, 5, 6](docs/01-network.md)), about 25 minutes:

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
kubectl apply -f kubernetes/rendered/namespace.yaml && kubectl apply -f kubernetes/rendered/
```

```bash
kubectl -n eshop get ingress eshop-ingress
```

Open the ADDRESS with `http://` in front. The load balancer needs a few minutes.

**5. Automatic deployments and monitoring:** [phase 10](docs/10-cicd.md) and [phase 11](docs/11-monitoring.md).

## Cleanup

**Delete the Ingress first.** The load balancer was made by Kubernetes, so Terraform cannot delete it. [Why, and how to check](docs/12-test-and-teardown.md#4-tear-down).

```bash
kubectl -n eshop delete ingress eshop-ingress
```

Wait until this prints nothing:

```bash
aws elbv2 describe-load-balancers --query "LoadBalancers[?LoadBalancerName=='eshop-alb'].LoadBalancerName" --output text
```

Then (this also deletes the database and all orders):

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
- Containers do not run as root and cannot write to their own disk. Images are scanned in ECR.
- The backend checks all input and looks up all prices itself.

**Kept simple on purpose.** Change these before real use: HTTP only, no customer login, one NAT Gateway, one database without standby, the app uses the main database user, and the Kubernetes API can be reached from any IP (it still needs an AWS login).

## What I learned

_Fill this in as you build: what surprised you, what broke, and how you fixed it._

## Ideas for later
- HTTPS with your own domain (ACM + Route 53)
- Autoscaling of pods (HorizontalPodAutoscaler) and nodes (Karpenter)
- GitOps with Argo CD
- Customer login with Amazon Cognito
