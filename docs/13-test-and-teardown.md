# Phase 13: Test everything, then tear it down

## 🎯 Goal
You have seen the system heal itself, scale and roll back. Then you remove everything, so nothing keeps billing.

`$SHOP` comes from [Phase 12](12-login.md#3-open-the-shop-with-https).

## 🛠 Experiments

### 1. Self-healing
Terminal 1 asks for the products twice per second:

```bash
while true; do curl -s -o /dev/null -w '%{http_code} ' "$SHOP/api/products"; sleep 0.5; done
```

Terminal 2 deletes a backend pod:

```bash
kubectl -n eshop delete "$(kubectl -n eshop get pods -l app=eshop-backend -o name | head -1)"
```

You should keep seeing `200`: the other two pods do the work, and a new one appears.

### 2. A bad release
With GitOps, you release through Git, and you go back through Git. Write a tag that does not exist:

```bash
git pull && sed -i '' 's/^  tag: .*/  tag: "does-not-exist"/' gitops/eshop/values.yaml
```

```bash
git commit -am "Test: a bad release" && git push
```

Argo CD looks every 2 to 3 minutes. Don't want to wait?

```bash
kubectl -n argocd annotate application eshop argocd.argoproj.io/refresh=normal --overwrite
```

```bash
kubectl -n eshop get pods
```

The new pods say `ErrImagePull` or `ImagePullBackOff`, and the old pods are still running. The shop still works, thanks to `maxUnavailable: 0`. Look for the reason, then go back:

```bash
kubectl -n eshop describe pod -l app=eshop-backend | grep -A8 Events
```

```bash
git revert --no-edit HEAD && git push
```

### 3. End-to-end test

```bash
./scripts/smoke-test.sh "$SHOP"
```

**Orders survive:** open an old order page again (`/orders/<id>`), after all these restarts. The pods are new, but the order is in RDS.

## 4. Tear down

**The order matters.** The ALB was made by the controller, not by Terraform. If you delete the cluster first, nobody is left to delete the ALB. It keeps billing, and it blocks the deletion of the VPC.

**First,** switch off automatic releases, so a later push does not look for an image registry that is gone:

```bash
gh variable delete DEPLOY_ENABLED
```

**Step 1.** Delete the Argo CD **Application**. It deletes everything it made: pods, Services, and the Ingress. The controller then deletes the ALB.

```bash
kubectl -n argocd delete application eshop
```

> Delete only the Ingress, and Argo CD makes it again. That is its job.

**Step 2.** Wait until this prints **nothing**:

```bash
aws elbv2 describe-load-balancers --query "LoadBalancers[?LoadBalancerName=='eshop-alb'].LoadBalancerName" --output text
```

**Step 3.** Delete the rest. This also deletes the **database with all orders**, all **customer accounts** and all images. It cannot be undone. Read the list, then type `yes`:

```bash
terraform -chdir=terraform destroy
```

It takes about 15 to 20 minutes.

**Step 4.** Check in the console (us-east-1) that these are gone:
- EKS: cluster `eshop-eks`
- EC2: instances, load balancers, target groups that start with `k8s-`, Elastic IPs
- RDS: `eshop-db`, and no snapshots
- VPC: `eshop-vpc`
- CloudFront: no distributions. Cognito: no user pool `eshop-customers`
- tomorrow: *Billing → Bills*

Remove the cluster from your kubectl settings (use the name from `kubectl config get-contexts`):

```bash
kubectl config delete-context "$(kubectl config get-contexts -o name | grep eshop-eks)"
```

**Keep the state bucket.** It costs almost nothing, and the next build uses it again. Terraform refuses to delete it (`prevent_destroy`). To remove it for good: delete that block in `terraform/bootstrap/main.tf`, empty the bucket in the S3 console, including all old versions, and run `terraform -chdir=terraform/bootstrap destroy`.

**Before the next build:**
- In `terraform.tfvars`, put a `#` in front of `github_repo`, `enable_monitoring`, `alert_email` and `alb_dns_name`. The load balancer gets a new address next time.
- In `gitops/eshop/values.yaml`, set the tag back to `v1`, because the old images are gone.

Then follow the phases again. The database starts empty.

## 🧠 Check yourself
1. Explain the whole project in 2 minutes, with [the diagram](diagrams/main-architecture.svg) and without notes.
2. What would you change before real customers use it? (Ideas: HTTPS up to the pods, 2 NAT Gateways, Multi-AZ database, own database user, autoscaling.)
3. Why must the Application go first?

**Done.** Write down what surprised you in the [README](../README.md#what-i-learned).
