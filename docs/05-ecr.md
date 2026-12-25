# Phase 5: ECR, your private image registry

## 🎯 Goal
Both images are in Amazon ECR, where the EKS nodes can pull them.

## 📂 Read first
- [`terraform/ecr.tf`](../terraform/ecr.tf): immutable tags, scan on push, keep the last 10
- [`scripts/push-images.sh`](../scripts/push-images.sh)

## 🛠 Build

### 1. Create the repositories

```bash
cd terraform
```

```bash
terraform apply -target=aws_ecr_lifecycle_policy.this
```

**4 to add.**

![Phase 5 apply: 4 resources and what each one needs](diagrams/phase-05-terraform-apply.svg)

### 2. Build and push

```bash
cd ..
```

```bash
./scripts/push-images.sh v1
```

The script does four things for each image. By hand it would be:

| Step | Command |
|---|---|
| Log in | `aws ecr get-login-password \| docker login --username AWS --password-stdin <registry>` |
| Build | `docker build --platform linux/amd64 --provenance=false -t <registry>/eshop-backend:v1 app/backend` |
| Tag | the `-t` above: registry + name + tag |
| Push | `docker push <registry>/eshop-backend:v1` |

> **`--provenance=false`** pushes one plain image per tag. Without it, Docker adds extra entries without a tag, and ECR says `ScanNotFoundException` when you ask for the scan of `v1`.
>
> **`--platform linux/amd64`** matters on a Mac with an M-chip. Your Mac is ARM, the nodes are Intel/AMD. Without it, the pods crash with `exec format error`.

## ✅ Verify

```bash
aws ecr describe-images --repository-name eshop-backend --query 'imageDetails[].[imageTags[0],imagePushedAt]' --output table
```

See the result of the security scan (it needs a minute):

```bash
aws ecr describe-image-scan-findings --repository-name eshop-backend --image-id imageTag=v1 --query 'imageScanFindings.findingSeverityCounts'
```

Now run `./scripts/push-images.sh v1` again. ECR **refuses** a changed image with a tag that exists. So `v1` always means the same code. The pipeline in Phase 10 uses the git commit as the tag.

## 🧠 Check yourself
1. What is wrong with using only the tag `latest`?
2. Who pulls the image: the pod or the node? Which IAM role is used?

## 💰 Cost
$0.10 per GB per month. A few cents.

**Next:** [Phase 6: RDS and secrets](06-rds-secrets.md)
