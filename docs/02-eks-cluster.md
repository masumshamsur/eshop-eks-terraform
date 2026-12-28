# Phase 2: EKS cluster

## 🎯 Goal
A Kubernetes cluster called `eshop-eks` with 2 worker nodes in the private subnets, and `kubectl` on your laptop connected to it.

![EKS cluster: control plane, nodes and add-ons](diagrams/phase-02-eks-cluster.svg)

## The words you need

| Word | In plain language |
|---|---|
| **Control plane** | The brain. Stores what you want and decides where things run. AWS runs it, **outside your VPC**. |
| **Worker node** | An EC2 server that runs your containers. These are yours. |
| **Pod** | The smallest unit: one running copy of your app, with its own IP address. |
| **Deployment** | "Keep 3 copies of this pod running." |
| **Service** | A fixed name for a group of pods, because pods come and go. |
| **Ingress** | Rules for traffic from outside: "`/api` goes to the backend". |
| **Load Balancer Controller** | A program in the cluster that reads the Ingress and builds a real AWS load balancer. |

## 📂 Read first
- [`eks.tf`](../terraform/eks.tf): the control plane and 4 add-ons
- [`node-groups.tf`](../terraform/node-groups.tf): the nodes
- [`iam.tf`](../terraform/iam.tf): who may do what. The comment at the top explains the three roles.

## 🛠 Build

> **AWS Free plan?** It refuses `t3.medium`. First set `node_instance_type = "c7i-flex.large"` in `terraform.tfvars`.

Still in the folder `terraform/`:

```bash
terraform apply \
  -target=aws_eks_addon.this \
  -target=aws_eks_pod_identity_association.lb_controller \
  -target=aws_iam_role_policy_attachment.lb_controller
```

**17 to add.** This takes about 15 minutes. Time to read [architecture.md](architecture.md).

![Phase 2 apply: 17 resources and what each one needs](diagrams/phase-02-terraform-apply.svg)

Connect kubectl:

```bash
aws eks update-kubeconfig --region us-east-1 --name eshop-eks
```

> This also makes `eshop-eks` the current cluster. Do you have others, such as `docker-desktop`? `kubectl config current-context` shows which one you talk to. Check it before you delete anything.

## ✅ Verify

```bash
kubectl get nodes -o wide
```

Two nodes, `Ready`, with IPs that start with `10.0.10.` and `10.0.20.`, and no external IP.

```bash
kubectl get pods -A
```

All `Running`. These belong to the 4 add-ons.

```bash
kubectl auth whoami
```

Kubernetes knows you by your AWS name. There is no Kubernetes password: every command uses your AWS login.

## 🔑 IAM in this phase

![IAM roles: who may do what](diagrams/phase-02-iam-roles.svg)

| Role | Who uses it | What for |
|---|---|---|
| `eshop-eks-cluster` | the EKS service | run the control plane |
| `eshop-eks-node` | the nodes | join the cluster, pull images |
| `eshop-eks-lb-controller` | only the controller's pods (Phase 8) | create load balancers |

The last one uses **EKS Pod Identity**: "pods with ServiceAccount X in namespace Y get role Z". So only those pods may create load balancers, not every pod on the node. The add-on `eks-pod-identity-agent` hands them the keys.

> [!IMPORTANT]
> The Pod Identity Agent gives a pod (**Load Balancer Controller pod, External Secrets Operator pod and CloudWatch agent pod**) temporary AWS keys for its own IAM role, so you never store keys in the cluster.
>
> The **frontend and backend pods get no keys**. They never call AWS with an IAM role.

![Pod Identity Agent: from a token to temporary AWS keys](diagrams/phase-02-pod-identity.svg)

## 🧠 Check yourself
1. Which part of the cluster does AWS run, and which part do you run?
2. Why do the nodes have no public IP? How do they still get their images?
3. Why does a pod get its own IAM role, instead of using the role of the node?

## 💰 Cost
The expensive phase: control plane $2.40 + 2 nodes about $2.10 per day. With `c7i-flex.large` the nodes are about $4.20 per day.

**Next:** [Phase 3: Application](03-application.md), or [Phase 5: ECR](05-ecr.md) if you did 3 and 4 already.
