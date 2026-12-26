# Troubleshooting

**Three commands find almost every problem:**

```bash
kubectl -n eshop get pods -o wide
```

```bash
kubectl -n eshop describe pod <pod-name>
```

Read the **Events** at the bottom.

```bash
kubectl -n eshop logs <pod-name> --previous
```

`--previous` shows the logs of the container that crashed.

**A rule of thumb:** a *timeout* is a network problem (security group, route table). *AccessDenied* is AWS IAM. *Forbidden* is Kubernetes RBAC.

## Worker nodes

### `The specified instance type is not eligible for Free Tier`
Your AWS account is on the Free plan, which allows only some EC2 types. Set an allowed one in `terraform/terraform.tfvars`, then run the same `terraform apply` again:

```hcl
node_instance_type = "c7i-flex.large"
```

It has 2 vCPUs and 4 GB, like `t3.medium`. Terraform replaces the failed node group; the cluster stays.

## Pods

### `CrashLoopBackOff`: the container starts, stops, starts, stops
Kubernetes waits longer after every crash. The reason is in the logs (`--previous`).

| You see | Fix |
|---|---|
| `Missing environment variable: DB_HOST` | Apply `configmap.yaml` from `rendered/eshop/templates/` |
| `could not prepare the database` + `ETIMEDOUT` | Network: see *Database* below |
| `password authentication failed` | The password just changed. It repairs itself within about 5 minutes. If not: `kubectl -n eshop get externalsecret` |
| `exec format error` | Image built for ARM. Use `./scripts/push-images.sh` with a new tag |
| `OOMKilled` in `describe` | More memory needed: raise `limits.memory` |

### `ImagePullBackOff`: the node cannot get the image

| Reason | Check |
|---|---|
| The tag does not exist | `aws ecr describe-images --repository-name eshop-backend` |
| The tag in `gitops/eshop/values.yaml` is from an older build | Set it back to `v1`, commit and push |
| No internet for the node | Does the route table of the private app subnets point to the NAT Gateway? |

### `Pending`: no node has room

| Event says | Fix |
|---|---|
| `Insufficient cpu` / `memory` | Lower `requests`, or raise `node_desired` (at most `node_max`) |
| `Too many pods` | A t3.medium holds 17 pods, a c7i-flex.large 29. Add a node |
| `no nodes available` | `kubectl get nodes`. Then EKS console → *Compute* → health issues |

### `CreateContainerConfigError`
The Secret `eshop-db` or the ConfigMap is missing.

```bash
kubectl -n eshop describe externalsecret eshop-db
```

*AccessDenied*: check that the operator runs in namespace `external-secrets` with ServiceAccount `external-secrets`. Installed before the IAM role existed? Then `kubectl -n external-secrets rollout restart deployment`.

### Running, but not ready (`0/1`)

| Pod | Reason |
|---|---|
| backend | It cannot reach the database. The log says `database health check failed` |
| both, after an update | `READINESS GATES 0/1` in `get pods -o wide`: the ALB says unhealthy. See below |

## Ingress and ALB

### The Ingress gets no ADDRESS

```bash
kubectl -n eshop describe ingress eshop-ingress
```

```bash
kubectl -n kube-system logs deployment/aws-load-balancer-controller --tail=30
```

| You see | Fix |
|---|---|
| nothing at all | Is the controller running? Phase 8 |
| `unable to resolve at least one subnet` | The public subnets need the tag `kubernetes.io/role/elb = 1` |
| `AccessDenied` | The ServiceAccount name must be `aws-load-balancer-controller` in namespace `kube-system`. Then restart the controller |

### Unhealthy targets, or error 502 / 503 / 504

| Code | Means |
|---|---|
| 502 | The pod closed the connection or gave a broken answer. Look at the pod logs |
| 503 | The target group has no targets. Are the pods running? Does the Service selector match the pod labels? |
| 504 | The pod did not answer in time |

EC2 console → *Target Groups* → *Targets* shows the reason for every pod. The health check pages are `/api/health` (backend) and `/healthz` (frontend).

### The wrong part answers

| You see | Reason |
|---|---|
| `/api/products` returns HTML | The rule for `/api` is missing: the frontend answers |
| The page loads, the products do not | The backend has a problem. Open `/api/health/ready` |
| The browser cannot connect at all | Did it change `http://` to `https://`? This lab has only HTTP |

## Database
Test the connection from inside a backend pod:

```bash
kubectl -n eshop exec deploy/eshop-backend -- node -e "require('net').connect(5432, process.env.DB_HOST).on('connect', () => { console.log('connected'); process.exit() }).on('error', e => { console.log(e.message); process.exit(1) }).setTimeout(5000, () => { console.log('timeout'); process.exit(1) })"
```

| Result | Fix |
|---|---|
| `connected` | The network is fine. Then it is the password: check the ExternalSecret |
| `timeout` | The security group `eshop-db` must allow port 5432 from the cluster security group |
| `ENOTFOUND` | `DB_HOST` is wrong: render the files again and apply the ConfigMap, then restart the backend |

## kubectl

| You see | Fix |
|---|---|
| `Unauthorized` / `must be logged in` | Another or expired AWS login. `aws sts get-caller-identity` must show the identity that created the cluster |
| `no such host`, or strange pods | You talk to another cluster. `kubectl config current-context` |
| timeout | Your IP is not in `allowed_api_cidrs` |
| `no matches for kind "ExternalSecret"` | Install External Secrets Operator first (Phase 6) |

## Terraform

| You see | Fix |
|---|---|
| `Error acquiring the state lock` | Another `terraform` is still running. Wait for it. Did one crash? `terraform force-unlock <ID>`, with the ID from the message |
| `Backend initialization required` | Run `terraform init`. After a change in `backend.tf`: `terraform init -reconfigure` |
| `NoSuchBucket` | Create the state bucket first: [Phase 1](01-network.md) |
| No IAM OIDC provider found for GitHub | Set `create_github_oidc_provider = true` |
| `EntityAlreadyExists` for the OIDC provider | Set `create_github_oidc_provider = false` |
| `destroy` hangs on a subnet or the VPC | The ALB is still there. Delete it in the EC2 console, together with its target groups and the security groups that start with `k8s-`. Then run `destroy` again |

## GitHub Actions

| You see | Fix |
|---|---|
| The deployment is skipped | The variable `DEPLOY_ENABLED` is not `true`, or you are not on `main` |
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | `github_repo` must be exactly `owner/name`. Upper and lower case count |
| Your `git push` is refused (*fetch first*) | GitHub added a release commit. Run `git pull --rebase`, then push again |
| *Write the new tag in Git* fails with 403 or *protected branch* | A rule on `main` forbids direct pushes |

## Argo CD

| You see | Fix |
|---|---|
| `OutOfSync` for a long time | Open the app in Argo CD, or `kubectl -n argocd describe application eshop`. The message is at the bottom |
| `Synced`, but still the old version | Did the workflow write the tag? `git pull`, then look in `gitops/eshop/values.yaml` |
| `registry is empty: use scripts/render-k8s.sh` | The Application has no values. Run the script again and apply `rendered/application.yaml` |
| Your change with `kubectl` disappears | Correct: Argo CD follows Git. Change Git |
| `Degraded` | A pod has a problem. See *Pods* above |
| The Application does not go away | Something in it can't be deleted, usually the Ingress. Is the Load Balancer Controller still running? |

## Login

| You see | Fix |
|---|---|
| *Login is not set up yet* | Phase 12, step 2: the backend does not know the Cognito values |
| *Open the shop at its https:// address* | Use the address from `terraform -chdir=terraform output shop_url` |
| Cognito says `redirect_mismatch` | You opened the shop at another address than the one in Cognito. Use `shop_url` |
| *Please log in again* directly after the login | The backend has old values. Run the script again and apply `rendered/application.yaml` |
| No email with the code | Look in the spam folder. Cognito's own sender allows about 50 emails per day |
| CloudFront: *Your account must be verified* | AWS does this with some new accounts. Open a support case (*Account and billing*, free) |
| CloudFront error 502 or 504 | `alb_dns_name` is wrong or from an older build |

## Docker on your laptop

| You see | Fix |
|---|---|
| `port is already allocated` | Another program uses 8080, 3000 or 5433. Change the **left** number in `docker-compose.yml` |
| `docker pull` or `build` hangs forever | Docker's login helper is stuck. Restart Docker Desktop |
