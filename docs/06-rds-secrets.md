# Phase 6: Database and secrets

## 🎯 Goal
PostgreSQL runs in the private database subnets. A program in the cluster, **External Secrets Operator**, can read the database password from AWS Secrets Manager.

## How the backend gets the password

```
RDS ──creates──> Secrets Manager ──> External Secrets Operator ──> Kubernetes Secret ──> backend pod
                 (AWS)               (reads it with an IAM role)   "eshop-db"            DB_USER, DB_PASSWORD
```

![Database password: from RDS to the backend](diagrams/phase-06-secrets-manager.svg)

Nobody types the password, and it is not in Terraform, Git or the YAML files. RDS changes it every 7 days. The operator copies the new one within 5 minutes, and the backend restarts itself when the old one stops working.

> [!NOTE]
> The **External Secrets Operator pod** needs AWS keys to read the password from Secrets Manager. It gets temporary ones for its own IAM role, `eshop-eks-external-secrets`, from the **Pod Identity Agent** ([Phase 2](02-eks-cluster.md)). No keys are stored in the cluster.
>
> The backend pod gets no AWS keys, only the database user and password.

## Who may connect to the database

![Security groups: who may connect to whom](diagrams/phase-06-security-groups.svg)

## 📂 Read first
- [`terraform/rds.tf`](../terraform/rds.tf): look for `manage_master_user_password`
- [`terraform/security-groups.tf`](../terraform/security-groups.tf): who may connect to port 5432
- [`terraform/secrets-manager.tf`](../terraform/secrets-manager.tf): permission to read **one** secret

## 🛠 Build

### 1. The database
Everything else in the Terraform folder is new now, so no `-target` any more:

```bash
cd terraform
```

```bash
terraform apply
```

**7 to add.** RDS needs about 10 minutes.

![Phase 6 apply: 7 resources and what each one needs](diagrams/phase-06-terraform-apply.svg)

How all the applies fit together: [main-terraform-applies](diagrams/main-terraform-applies.svg).

### 2. External Secrets Operator
This is your first Helm chart. **Helm** is a package manager for Kubernetes. A **chart** is a package. `values.yaml` holds your settings.

```bash
cd ..
```

```bash
helm repo add external-secrets https://charts.external-secrets.io
```

```bash
helm upgrade --install external-secrets external-secrets/external-secrets \
  --version 2.15.0 \
  --namespace external-secrets --create-namespace \
  --values helm/external-secrets/values.yaml \
  --wait
```

## ✅ Verify

The database is available, and **not** public:

```bash
aws rds describe-db-instances --db-instance-identifier eshop-db --query 'DBInstances[0].[DBInstanceStatus,PubliclyAccessible,StorageEncrypted]' --output table
```

Three pods, `Running`:

```bash
kubectl -n external-secrets get pods
```

The secret exists. This shows its name, not its value:

```bash
terraform -chdir=terraform output -raw db_secret_arn
```

## Good to know
- **The backend uses the main database user.** That keeps this lab simple. In production you create a second user with fewer rights.
- **Every pod in the cluster can reach port 5432**, because pods share the security group of their node. They still need the password.

## 🧠 Check yourself
1. Your laptop cannot connect to this database. Name two reasons.
2. Why does the rule for port 5432 point to a security group, and not to an IP address?
3. A Kubernetes Secret is only encoded (base64). Who can read it, and how do you limit that?

## 💰 Cost
db.t4g.micro + 20 GB: about $0.45 per day. The secret: $0.40 per month.

**Next:** [Phase 7: Kubernetes](07-kubernetes.md)
