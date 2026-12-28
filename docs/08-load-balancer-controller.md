# Phase 8: Helm and the AWS Load Balancer Controller

## 🎯 Goal
The AWS Load Balancer Controller runs in the cluster. It waits for an Ingress, and builds a load balancer when it sees one.

## 📂 Read first
- [`helm/aws-load-balancer-controller/values.yaml`](../helm/aws-load-balancer-controller/values.yaml)
- [`terraform/iam.tf`](../terraform/iam.tf), the last part: its IAM role. You created it in Phase 2.

Two things must match: the **ServiceAccount name** in `values.yaml` and in `iam.tf`. That is how the pods get their IAM role.

> [!NOTE]
> The **Load Balancer Controller pod** needs AWS keys to create the load balancer. It gets temporary ones for its own IAM role, `eshop-eks-lb-controller`, from the **Pod Identity Agent** ([Phase 2](02-eks-cluster.md)). No keys are stored in the cluster.

## 🛠 Build

```bash
helm repo add eks https://aws.github.io/eks-charts
```

```bash
helm repo update eks
```

```bash
helm upgrade --install aws-load-balancer-controller eks/aws-load-balancer-controller \
  --version 3.8.0 \
  --namespace kube-system \
  --values helm/aws-load-balancer-controller/values.yaml \
  --set vpcId="$(terraform -chdir=terraform output -raw vpc_id)" \
  --wait
```

## ✅ Verify

```bash
kubectl -n kube-system get deployment aws-load-balancer-controller
```

`READY 2/2`.

```bash
kubectl get ingressclass
```

There is a class `alb`. An Ingress that says `ingressClassName: alb` is for this controller.

```bash
kubectl -n kube-system logs deployment/aws-load-balancer-controller --tail=20
```

No `AccessDenied`. There is no load balancer yet, because there is no Ingress.

```bash
helm list -A
```

Your two Helm releases, with their versions.

## 🧠 Check yourself
1. What does the controller do? What does it **not** do? (Does your customers' traffic go through it?)
2. What happens to the shop when both controller pods are down for 10 minutes?
3. Why install this with Helm, instead of writing the YAML yourself?

**Next:** [Phase 9: Ingress and ALB](09-ingress.md)
