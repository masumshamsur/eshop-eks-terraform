# Phase 1: Network

## 🎯 Goal
A private network (VPC) over 2 Availability Zones, with three layers: **public** for the load balancer, **private app** for the EKS nodes, **private db** for the database.

| Layer | Zone a | Zone b | Way to the internet |
|---|---|---|---|
| Public | 10.0.1.0/24 | 10.0.2.0/24 | Internet Gateway, both directions |
| Private app | 10.0.10.0/24 | 10.0.20.0/24 | NAT Gateway, outbound only |
| Private db | 10.0.21.0/24 | 10.0.22.0/24 | none |

## 📂 Read first
In this order, all short:
1. [`variables.tf`](../terraform/variables.tf) and [`locals.tf`](../terraform/locals.tf): the settings
2. [`vpc.tf`](../terraform/vpc.tf), [`subnets.tf`](../terraform/subnets.tf)
3. [`internet-gateway.tf`](../terraform/internet-gateway.tf), [`nat-gateway.tf`](../terraform/nat-gateway.tf)
4. [`route-tables.tf`](../terraform/route-tables.tf): **the most important one**

## 🛠 Build

### 1. Your settings

```bash
cd terraform
```

```bash
cp terraform.tfvars.example terraform.tfvars
```

The values are fine as they are. Your copy is in `.gitignore`.

> **Building it again, with your old `terraform.tfvars`?** Put a `#` in front of `github_repo`, `enable_monitoring`, `alert_email` and `alb_dns_name`. You switch them on again in phases 10, 11 and 12. Otherwise Phase 6 creates all of that too early.

### 2. A safe place for the state

Terraform writes down what it has built, in a file called the **state**. Without it, Terraform does not know your VPC any more. So it goes to S3, before you build anything:

![Remote state: one file in S3, with a lock](diagrams/phase-01-remote-state.svg)

Create the bucket. **3 to add:**

```bash
terraform -chdir=bootstrap init && terraform -chdir=bootstrap apply
```

Make your `backend.tf`. This command puts your account number in the bucket name:

```bash
sed "s/YOUR_ACCOUNT_ID/$(aws sts get-caller-identity --query Account --output text)/" backend.tf.example > backend.tf
```

`backend.tf` is in `.gitignore`, because the repository is public and your account number is not.

### 3. Prepare Terraform

```bash
terraform init
```

`init` connects Terraform to your bucket, and downloads the AWS provider: the plugin that knows how to talk to AWS. Look for `Successfully configured the backend "s3"!`

Does it ask to copy an existing state? Your last build is deleted, so that state is empty. Both answers are fine.

```bash
terraform fmt -check && terraform validate
```

### 4. Create only the network

The folder describes the **whole** project. With `-target` you build only a part of it, plus everything that part needs:

```bash
terraform apply \
  -target=aws_route.public_internet \
  -target=aws_route.private_app_nat \
  -target=aws_route_table_association.public \
  -target=aws_route_table_association.private_app \
  -target=aws_route_table_association.private_db
```

Terraform shows the plan first: **23 to add**. Read it, then type `yes`. It takes about 3 minutes.

![Phase 1 apply: 23 resources and what each one needs](diagrams/phase-01-terraform-apply.svg)

> Terraform warns that `-target` is for special cases. True: we use it to learn step by step. In real work you run a plain `terraform apply`.

## ✅ Verify

**Console:** VPC → *Your VPCs* → `eshop-vpc` → tab **Resource map**. Follow the lines: subnet → route table → gateway.

**CLI:** the database route table must have only one route, `local`:

```bash
aws ec2 describe-route-tables --filters Name=tag:Name,Values=eshop-private-db-rt --query 'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId]' --output table
```

**The state is in S3.** One file, after your first apply:

```bash
aws s3 ls "s3://eshop-tfstate-$(aws sts get-caller-identity --query Account --output text)" --recursive
```

**See the lock work:** run `terraform apply` in one terminal, and leave it waiting at the question. Run `terraform plan` in a second terminal: *Error acquiring the state lock*. Answer `no` in the first one.

## Good to know

**One NAT Gateway or two?** We use one, to save about $1.10 per day. It lives in zone a. If zone a fails, the nodes in zone b lose outbound internet too. In production you set `single_nat_gateway = false` and get one per zone.

**Why does the bucket have its own folder?** Terraform can't keep its state in a bucket that does not exist yet. So `bootstrap/` keeps its own small state on your laptop. `terraform destroy` in the main folder never touches the bucket.

## 🧠 Check yourself
1. What makes a subnet "public"? (It is not the name.)
2. Why do private nodes need a NAT Gateway? Name one thing they download.
3. Two people run `terraform apply` at the same moment. What happens with a local state, and what with S3?
4. What do the tags `kubernetes.io/role/elb` do? When are they used?

## 💰 Cost
The NAT Gateway starts billing: about $1.10 per day. The state bucket costs almost nothing.

**Next:** [Phase 2: EKS cluster](02-eks-cluster.md)
