# eShop v2: the plan for the next build

**Nothing on this page is built yet.** It shows what changes when the shop gets three new parts:

| New part | What it gives you | Phase |
|---|---|---|
| Terraform state in S3, with locking | the state survives a broken laptop, and two applies can't run at once | 1 |
| GitOps with Argo CD | Git decides what runs, and GitHub needs no access to the cluster | 10 |
| Customer login with Amazon Cognito | customers have accounts and see only their own orders | 12 (new) |

![eShop v2](diagrams/v2/main-architecture-v2.svg)

## The phases

| Phase | Change |
|---|---|
| 0 | none |
| **1 Network** | **first create the state bucket**, then as before |
| 2 to 9 | almost the same. In Phase 7, the YAML files come from a small Helm chart |
| **10 CI/CD** | **Argo CD replaces `kubectl set image`** |
| 11 Monitoring | none |
| **12 Login** | **new: CloudFront and Cognito** |
| 13 Test and teardown | was Phase 12, with a new order for deleting |

## 1. Terraform state in S3

![Remote state](diagrams/v2/phase-01-remote-state.svg)

The code is ready: [terraform/bootstrap](../terraform/bootstrap/main.tf) and [backend.tf.example](../terraform/backend.tf.example). There is nothing to move, because the first build is deleted and the state is empty.

Keep the bucket when you delete the rest. It holds the state, so it must be the last thing to go.

## 2. GitOps with Argo CD

![GitOps](diagrams/v2/phase-10-gitops-argocd.svg)

| File | Change |
|---|---|
| `gitops/eshop/` | new: the files from `kubernetes/` as a small Helm chart. `values.yaml` holds the image tag |
| `gitops/application.yaml.example` | new: tells Argo CD which repository and folder to follow |
| `helm/argocd/values.yaml` | new: a small Argo CD installation |
| `.github/workflows/deploy.yml` | the kubectl steps go. New last step: write the tag in `values.yaml` |
| `terraform/github-actions.tf` | the EKS access entry and `eks:DescribeCluster` go: GitHub may only push images |
| `kubernetes/rbac-deployer.yaml` | deleted, not needed any more |
| `scripts/render-k8s.sh` | changed: fills in the Application instead of every YAML file |

**The account number stays private.** The repository is public, so the registry address, database address and secret name don't go into Git. You give them to Argo CD once, in an Application file that stays on your laptop (in `.gitignore`).

**The new step makes a commit.** After every deployment, the workflow adds one commit with the new tag, as `github-actions[bot]`. Run `git pull` before your next push.

## 3. Customer login with Cognito

![Login](diagrams/v2/phase-12-cognito-login.svg)

**Why CloudFront?** Cognito only sends people back to an HTTPS address. The load balancer can't have HTTPS without your own domain. CloudFront gives you a free address that has it.

| Part | Change |
|---|---|
| `terraform/cognito.tf` | new: user pool, app client, address of the login page |
| `terraform/cloudfront.tf` | new: HTTPS in front of the load balancer. It must not cache `/api` |
| `migrations/002_...sql` | new: `orders` gets a `user_id` column |
| `backend/src/middleware/auth.ts` | new: checks the token |
| Orders API | creating and reading an order needs a login. New: `GET /api/orders`, my orders |
| Frontend | log in, log out, a "My orders" page |
| `docker-compose.yml` | a test user, so the shop still works without AWS |
| `scripts/smoke-test.sh` | also checks that an order without a login gets `401` |

**Two steps, in this order:** the load balancer must exist first (Phase 9). Then you give its address to Terraform, which creates CloudFront and Cognito.

## Deleting everything: the new order

1. Delete the Argo CD **Application**, with everything it made. If you delete only the Ingress, Argo CD makes it again.
2. Wait until the load balancer is gone.
3. `terraform destroy`
4. Keep the state bucket for the next build.

## The diagrams

| Diagram today | In v2 |
|---|---|
| `main-architecture` | new version: `main-architecture-v2` |
| `phase-10-deploy-workflow` | replaced by `phase-10-gitops-argocd` |
| `phase-10-terraform-apply` | redrawn: 2 resources instead of 3 |
| `phase-09-ingress-cheatsheet` | small change: CloudFront in front of the load balancer |
| `phase-10-ci-workflow` | small change: it checks the Helm chart |
| `main-terraform-applies` | gets the Phase 1 bucket and the Phase 12 apply |
| `phase-01-remote-state`, `phase-12-cognito-login` | new |
| `phase-12-terraform-apply` | new, drawn when the code exists |
| all others | stay the same |

## Check before you start
- **CloudFront:** AWS sometimes asks new accounts for a verification first. Create a test distribution early, not in Phase 12.
- **Memory on the nodes:** Argo CD adds several pods. Look at `kubectl top nodes` after installing it.
