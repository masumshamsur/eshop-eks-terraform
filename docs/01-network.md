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

### 2. Prepare Terraform

```bash
terraform init
```

`init` downloads the AWS provider: the plugin that knows how to talk to AWS.

```bash
terraform fmt -check && terraform validate
```

### 3. Create only the network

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

## Good to know

**One NAT Gateway or two?** We use one, to save about $1.10 per day. It lives in zone a. If zone a fails, the nodes in zone b lose outbound internet too. In production you set `single_nat_gateway = false` and get one per zone.

**Where is the state?** Terraform remembers what it created in `terraform.tfstate`, on your laptop. Never edit or delete it, and never commit it. To keep it safely in S3, follow the three steps in [`backend.tf.example`](../terraform/backend.tf.example). You can do that now or later.

## 🧠 Check yourself
1. What makes a subnet "public"? (It is not the name.)
2. Why do private nodes need a NAT Gateway? Name one thing they download.
3. What do the tags `kubernetes.io/role/elb` do? When are they used?

## 💰 Cost
The NAT Gateway starts billing: about $1.10 per day.

**Next:** [Phase 2: EKS cluster](02-eks-cluster.md)
