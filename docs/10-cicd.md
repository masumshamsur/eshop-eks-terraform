# Phase 10: CI/CD with GitHub Actions

## 🎯 Goal
You push code to `main`. GitHub tests it, builds two images, and updates the shop without downtime. No AWS keys are stored in GitHub.

| Workflow | When | What |
|---|---|---|
| [`ci.yml`](../.github/workflows/ci.yml) | every pull request, and `main` | lint, tests, image builds, Terraform and Kubernetes checks |
| [`deploy.yml`](../.github/workflows/deploy.yml) | `main`, when `app/` changed | the same checks, then push to ECR and `kubectl set image` |

![CI workflow: the jobs and steps in ci.yml](diagrams/phase-10-ci-workflow.svg)

![Deploy workflow: the jobs and steps in deploy.yml](diagrams/phase-10-deploy-workflow.svg)

**Terraform is not in the pipeline, on purpose.** A mistake in the app costs a rollback. A mistake in the infrastructure can delete a database. A person should read that plan.

## How GitHub gets into AWS (OIDC)

```
GitHub: "This job runs in repo X, branch main" (signed token)
AWS:    checks the token against the trust policy, gives keys that expire after an hour
```

Then there are **two** permissions:
1. **IAM** ([`github-actions.tf`](../terraform/github-actions.tf)): push images, find the cluster.
2. **Kubernetes RBAC** ([`rbac-deployer.yaml`](../kubernetes/rbac-deployer.yaml)): change Deployments in `eshop`. It cannot read Secrets.

## 🛠 Build

### 1. Put the project on GitHub

```bash
git init -b main
```

```bash
git add . && git status
```

**Look at the list.** There must be no `terraform.tfvars`, no `.tfstate`, no `node_modules` and no `kubernetes/rendered`. Then:

```bash
git commit -m "eShop on EKS"
```

```bash
gh repo create eshop-eks-terraform --private --source=. --push
```

The first run does only the checks. The deploy job is skipped, because `EKS_CLUSTER` is not set yet.

### 2. Create the deploy role
In `terraform/terraform.tfvars`, set your repository:

```hcl
github_repo = "your-user/eshop-eks-terraform"
```

Does your AWS account already trust GitHub? If this prints a line, yes. If it prints nothing, also set `create_github_oidc_provider = true`.

```bash
aws iam list-open-id-connect-providers --output text | grep token.actions.githubusercontent.com
```

```bash
terraform -chdir=terraform apply
```

**3 to add** (or 4, with the provider).

![Phase 10 apply: 3 resources and what each one needs](diagrams/phase-10-terraform-apply.svg)

### 3. Give the role its Kubernetes rights

```bash
kubectl apply -f kubernetes/rendered/rbac-deployer.yaml
```

### 4. Tell GitHub where to deploy
The role is not a password, but it contains your AWS account number. As a secret, GitHub hides it in the logs. Set `EKS_CLUSTER` last: it switches the deploy job on.

```bash
gh secret set AWS_ROLE_ARN --body "$(terraform -chdir=terraform output -raw github_deploy_role_arn)"
```

```bash
gh variable set AWS_REGION --body us-east-1
```

```bash
gh variable set EKS_CLUSTER --body eshop-eks
```

### 5. Deploy
Change the headline in `app/frontend/src/pages/HomePage.tsx`, then:

```bash
git commit -am "New headline" && git push
```

```bash
gh run watch
```

## ✅ Verify
- Reload the shop: the new headline is there.
- The image tag is now a commit:

```bash
kubectl -n eshop get deployments -o wide
```

- The deploy role may not read secrets. The answer must be `no`:

```bash
kubectl -n eshop auth can-i get secrets --as=test --as-group=eshop-deployers
```

> **From now on the pipeline decides the image.** If you change the YAML and apply it yourself, first run `./scripts/render-k8s.sh <commit>` with the tag that is running now. `v1` would bring back the old version.

## 🧠 Check yourself
1. What could a thief do with an AWS key stored in GitHub? Why is OIDC better?
2. Why is the image tag the commit, and not `latest`?
3. The new pods never become ready. What do your customers see? What does the pipeline do?

**Next:** [Phase 11: Monitoring](11-monitoring.md)
