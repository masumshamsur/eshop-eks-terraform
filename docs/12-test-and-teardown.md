# Phase 12: Test everything, then tear it down

## 🎯 Goal
You have seen the system heal itself, scale and roll back. Then you remove everything, so nothing keeps billing.

`$SHOP` comes from [Phase 9](09-ingress.md#-verify).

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

```bash
kubectl -n eshop set image deployment/eshop-backend backend=nginx:this-tag-does-not-exist
```

```bash
kubectl -n eshop get pods
```

The new pod says `ErrImagePull` or `ImagePullBackOff`, and the 3 old pods are still running. The shop still works, thanks to `maxUnavailable: 0`. Look for the reason, then go back:

```bash
kubectl -n eshop describe pod -l app=eshop-backend | grep -A8 Events
```

```bash
kubectl -n eshop rollout undo deployment/eshop-backend
```

### 3. End-to-end test

```bash
./scripts/smoke-test.sh "$SHOP"
```

**Orders survive:** open an old order page again (`/orders/<id>`), after all these restarts. The pods are new, but the order is in RDS.

## 4. Tear down

**The order matters.** The ALB was made by the controller, not by Terraform. If you delete the cluster first, nobody is left to delete the ALB. It keeps billing, and it blocks the deletion of the VPC.

**First,** switch off automatic deployments, so a later push does not look for a cluster that is gone:

```bash
gh variable delete EKS_CLUSTER
```

**Step 1.** Delete the Ingress. The controller then deletes the ALB:

```bash
kubectl -n eshop delete ingress eshop-ingress
```

**Step 2.** Wait until this prints **nothing**:

```bash
aws elbv2 describe-load-balancers --query "LoadBalancers[?LoadBalancerName=='eshop-alb'].LoadBalancerName" --output text
```

**Step 3.** Delete the rest. This also deletes the **database with all orders** and all images. It cannot be undone. Read the list, then type `yes`:

```bash
terraform -chdir=terraform destroy
```

It takes about 15 minutes.

**Step 4.** Check in the console (us-east-1) that these are gone:
- EKS: cluster `eshop-eks`
- EC2: instances, load balancers, target groups that start with `k8s-`, Elastic IPs
- RDS: `eshop-db`, and no snapshots
- VPC: `eshop-vpc`
- tomorrow: *Billing → Bills*

Remove the cluster from your kubectl settings (use the name from `kubectl config get-contexts`):

```bash
kubectl config delete-context "$(kubectl config get-contexts -o name | grep eshop-eks)"
```

**Did you create the S3 state bucket?** It costs almost nothing. To delete it, empty it first in the S3 console, including all old versions. Then run `terraform destroy` in `terraform/bootstrap`.

**Want it back later?** Follow phases 1, 2 and 5–9 again. The database starts empty.

## 🧠 Check yourself
1. Explain the whole project in 2 minutes, with [the diagram](diagrams/main-architecture.svg) and without notes.
2. What would you change before real customers use it? (Ideas: HTTPS, 2 NAT Gateways, Multi-AZ database, login, own database user, autoscaling.)
3. Why must the Ingress go first?

**Done.** Write down what surprised you in the [README](../README.md#what-i-learned).
