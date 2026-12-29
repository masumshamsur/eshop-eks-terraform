# Phase 10: CI/CD with GitHub Actions and Argo CD

## 🎯 Goal
You push code to `main`. GitHub tests it, builds two images, and writes the new version in Git. **Argo CD**, inside your cluster, sees the new version and updates the shop without downtime. No AWS keys are stored in GitHub, and GitHub has no access to the cluster.

| Who | When | What |
|---|---|---|
| [`ci.yml`](../.github/workflows/ci.yml) | every pull request, and `main` | lint, tests, image builds, Terraform and Kubernetes checks |
| [`deploy.yml`](../.github/workflows/deploy.yml) | `main`, when `app/` changed | the same checks, push to ECR, write the new tag in [`values.yaml`](../gitops/eshop/values.yaml) |
| **Argo CD** | every 2 to 3 minutes | compares Git with the cluster, and makes the cluster match |

![GitOps with Argo CD](diagrams/phase-10-gitops-argocd.svg)

**GitOps in one sentence:** Git says what must run, and a program in the cluster makes it so.

![CI workflow: the jobs and steps in ci.yml](diagrams/phase-10-ci-workflow.svg)

**Terraform is not in the pipeline, on purpose.** A mistake in the app costs a rollback. A mistake in the infrastructure can delete a database. A person should read that plan.

## How GitHub gets into AWS (OIDC)

```
GitHub: "This job runs in repo X, branch main" (signed token)
AWS:    checks the token against the trust policy, gives keys that expire after an hour
```

The role ([`github-actions.tf`](../terraform/github-actions.tf)) may do one thing: push images to your two repositories.

## 🛠 Build

### 1. Your code must be on `main`
Argo CD follows `main`, and AWS accepts only workflows from `main`. Did you work on another branch? Open a pull request, wait for the green checks, and merge it on GitHub:

```bash
gh pr create --base main --fill
```

```bash
git switch main && git pull
```

The deployment is skipped for now, because `DEPLOY_ENABLED` is not set yet.

**Check the tag.** It must be a tag that exists in ECR now. After a new build that is `v1`, from Phase 5:

```bash
grep 'tag:' gitops/eshop/values.yaml
```

Something else? Change it back to `v1`, commit and push.

### 2. Create the GitHub role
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

**2 to add** (or 3, with the provider).

![Phase 10 apply: 2 resources and what each one needs](diagrams/phase-10-terraform-apply.svg)

### 3. Install Argo CD

```bash
helm repo add argo https://argoproj.github.io/argo-helm
```

```bash
helm upgrade --install argocd argo/argo-cd --version 10.20.14 --namespace argocd --create-namespace --values helm/argocd/values.yaml --wait
```

### 4. Tell Argo CD what to follow
The **Application** says which repository and folder. The script makes it, with the values of your account:

```bash
./scripts/render-k8s.sh
```

Read `rendered/application.yaml`, then:

```bash
kubectl apply -f rendered/application.yaml
```

Argo CD finds the Deployments you made by hand in Phase 7, and takes them over. Nothing restarts.

```bash
kubectl -n argocd get application eshop
```

`Synced` = the cluster matches Git. `Healthy` = everything works.

> **From now on, don't use `kubectl apply` for the app.** Argo CD changes it back. Change Git instead.

### 5. Look at it
The page of Argo CD is not on the internet. Open a tunnel, and leave it running:

```bash
kubectl -n argocd port-forward svc/argocd-server 8081:443
```

Get the password in a second terminal:

```bash
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
```

Open **https://localhost:8081**, user `admin`. The browser warns you, because Argo CD made its own certificate. For your own tunnel that is fine. Click on `eshop` to see everything it manages. [How to read that page](#how-to-read-the-argo-cd-tree).

### 6. Switch on automatic releases
The role is not a password, but it contains your AWS account number. As a secret, GitHub hides it in the logs. Set `DEPLOY_ENABLED` last: it is the switch.

```bash
gh secret set AWS_ROLE_ARN --body "$(terraform -chdir=terraform output -raw github_deploy_role_arn)"
```

```bash
gh variable set AWS_REGION --body us-east-1
```

```bash
gh variable set DEPLOY_ENABLED --body true
```

### 7. Release something
Change the headline in `app/frontend/src/pages/HomePage.tsx`, then:

```bash
git commit -am "New headline" && git push
```

```bash
gh run watch
```

GitHub has now added a commit with the new tag. Get it, or your next push is refused:

```bash
git pull
```

## ✅ Verify
- Watch Argo CD update the pods (`Ctrl+C` to stop):

```bash
kubectl -n eshop get pods -w
```

- Reload the shop: the new headline is there.
- Git and the cluster say the same tag:

```bash
grep 'tag:' gitops/eshop/values.yaml && kubectl -n eshop get deployments -o wide
```

**Try this:** change something by hand, and watch Argo CD undo it within seconds.

```bash
kubectl -n eshop scale deployment eshop-frontend --replicas=4
```

```bash
kubectl -n eshop get deployment eshop-frontend
```

## How to read the Argo CD tree

![The eshop application in Argo CD, after the first release](images/argocd-tree.png)

Read it from left to right: each part creates the next one.

| Column | What it is |
|---|---|
| 1. `eshop` | the Argo CD Application |
| 2. The 9 parts | the YAML files in Git: ConfigMap, Namespace, 2 Services, 2 Deployments, ExternalSecret, SecretStore and Ingress |
| 3. `rs` and `secret` | made by Kubernetes and the External Secrets Operator, not by you |
| 4. `pod` | the 5 running pods |

- **Why are there 3 `rs` (ReplicaSets) for each Deployment?** Each one is a version of the pods: `rev:1` is the first deployment (Phase 7), `rev:2` is the restart in Phase 9, and `rev:3` is the new release. Only the newest one has pods. Kubernetes keeps the old ones so it can go back.
- **💚 The heart** means healthy. **✅ The check mark** means the same as in Git. Pods have only a heart, because they are not in Git themselves.
- **At the top** you see `main` and a commit ID. That is the commit GitHub made with the new tag.

## Good to know
- **A green run does not mean "live".** It means: tested, in ECR, and in Git. Argo CD shows when it is live.
- **Going back** is a Git command: `git revert <the release commit>` and push.
- **Branch protection:** if you forbid direct pushes to `main`, the workflow can't write the tag. Then let it open a pull request instead.

## 🧠 Check yourself
1. What could a thief do with an AWS key stored in GitHub? Why is OIDC better?
2. Push or pull: how did the new version get into the cluster? Why is that safer?
3. Why must the image be in ECR before the tag is in Git?
4. The new pods never become ready. What do your customers see? What do you do?

## 💰 Cost
Nothing extra. Argo CD runs on the nodes you already pay for.

**Next:** [Phase 11: Monitoring](11-monitoring.md)
