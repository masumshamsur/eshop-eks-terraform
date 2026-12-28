# Phase 11: Monitoring with CloudWatch

## 🎯 Goal
The logs of all containers are in CloudWatch, there is one dashboard for all three tiers, and alarms can send you an email.

## 📂 Read first
[`terraform/monitoring.tf`](../terraform/monitoring.tf). Everything in it is optional and starts with `enable_monitoring`.

| Part | What it does |
|---|---|
| CloudWatch agent (on every node) | sends CPU and memory of nodes and pods |
| Fluent Bit (on every node) | sends everything your containers print |
| Alarms | node CPU over 80%, node memory over 80%, more than 10 server errors in 5 minutes |
| Dashboard `eshop` | load balancer, pods, nodes, database, latest errors |

> [!NOTE]
> The **CloudWatch agent pod** needs AWS keys to send metrics and logs to CloudWatch. It gets temporary ones for its own IAM role, `eshop-eks-cloudwatch-agent`, from the **Pod Identity Agent** ([Phase 2](02-eks-cluster.md)). No keys are stored in the cluster.

## 🛠 Build

Phase 9 must be done: the alarm for server errors needs the load balancer. In `terraform/terraform.tfvars`:

```hcl
enable_monitoring = true
alert_email       = "you@example.com"
```

```bash
terraform -chdir=terraform apply
```

![Phase 11 apply: 13 resources and what each one needs](diagrams/phase-11-terraform-apply.svg)

**About 13 to add.** You get an email from AWS: click the link to confirm it, or you get no alarms.

Make some traffic:

```bash
for i in $(seq 1 100); do curl -s -o /dev/null "$SHOP/api/products"; done
```

(`$SHOP` comes from [Phase 9](09-ingress.md#-verify).)

## ✅ Verify

Wait 5 minutes, then:

**Dashboard:** CloudWatch console → *Dashboards* → `eshop`.

**Pods:** CloudWatch console → *Container Insights* → cluster `eshop-eks`.

**Logs:** CloudWatch console → *Logs Insights* → log group `/aws/containerinsights/eshop-eks/application`. The backend writes JSON, so you can search every field:

```
fields @timestamp, log_processed.msg, log_processed.orderId, log_processed.totalCents
| filter kubernetes.container_name = "backend" and log_processed.msg = "order created"
| sort @timestamp desc
```

No results yet? You can place orders from [Phase 12](12-login.md). Until then, search for `log_processed.msg = "request completed"`.

**Straight from Kubernetes,** without CloudWatch:

```bash
kubectl -n eshop logs -l app=eshop-backend --tail=20 --prefix
```

```bash
kubectl -n eshop get events --sort-by=.lastTimestamp
```

Events tell you what Kubernetes did: scheduled, pulled, started, killed. They disappear after about an hour.

## 🧠 Check yourself
1. A customer says "my order failed 10 minutes ago". Where do you look first?
2. The pod is gone. Can you still read its logs? Where?
3. Why do we log JSON, and not normal sentences?

## 💰 Cost
Container Insights bills for the metrics and logs it collects, on top of the other costs. It is small for this lab, but check *Cost Explorer* after a day, and set `enable_monitoring = false` when you don't need it.

**Next:** [Phase 12: Customer login](12-login.md)
