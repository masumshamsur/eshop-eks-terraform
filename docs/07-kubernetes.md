# Phase 7: Deployments and Services

## 🎯 Goal
3 backend pods and 2 frontend pods run on your nodes, and the backend is connected to RDS. Nobody can reach them from outside yet. That is Phase 9.

## 📂 Read first
In [`gitops/eshop/templates/`](../gitops/eshop/templates), in this order:
1. `namespace.yaml`, `configmap.yaml`
2. `external-secret.yaml`: where the password comes from
3. **`backend-deployment.yaml`**: the important one, read every comment
4. `backend-service.yaml`
5. the two `frontend-…` files: the same ideas again

**What is `{{ .Values.db.host }}`?** These files are a small **Helm chart**: YAML with gaps. Helm fills the gaps with the values from [`values.yaml`](../gitops/eshop/values.yaml). In Phase 10, Argo CD uses the same chart.

**The three probes**

| Probe | Question | If the answer is no |
|---|---|---|
| startup | Have you started? | keep waiting, then restart |
| readiness | Can you take requests? | send no traffic, **no** restart |
| liveness | Are you alive? | restart the container |

## 🛠 Build

### 1. Fill in your values
This script asks Terraform for the addresses of your account, and lets Helm fill the gaps:

```bash
./scripts/render-k8s.sh v1
```

The result is plain YAML in `rendered/`. Compare one file, to see that nothing magic happened:

```bash
diff gitops/eshop/templates/configmap.yaml rendered/eshop/templates/configmap.yaml
```

### 2. Apply, one step at a time

```bash
kubectl apply -f rendered/eshop/templates/namespace.yaml
```

```bash
kubectl apply -f rendered/eshop/templates/configmap.yaml -f rendered/eshop/templates/external-secret.yaml
```

Wait until the password has arrived (`SecretSynced`):

```bash
kubectl -n eshop get externalsecret
```

```bash
kubectl apply -f rendered/eshop/templates/backend-deployment.yaml -f rendered/eshop/templates/backend-service.yaml
```

```bash
kubectl apply -f rendered/eshop/templates/frontend-deployment.yaml -f rendered/eshop/templates/frontend-service.yaml
```

```bash
kubectl -n eshop rollout status deployment/eshop-backend
```

## ✅ Verify

```bash
kubectl -n eshop get pods -o wide
```

5 pods, `Running`, `1/1`, spread over 2 nodes. Every pod has its own IP address from your VPC.

What did the backend do when it started? (JSON lines: created the tables, then `listening`)

```bash
kubectl -n eshop logs -l app=eshop-backend --tail=5
```

Open a private tunnel from your laptop to the backend:

```bash
kubectl -n eshop port-forward svc/eshop-backend-svc 9000:80
```

In a second terminal:

```bash
curl http://localhost:9000/api/health/ready
```

`"database":"ok"` means: pod → security group → RDS → password, it all works. Stop the tunnel with `Ctrl+C`.

**Try this:** delete a pod and watch a new one appear.

```bash
kubectl -n eshop delete pod -l app=eshop-frontend
```

```bash
kubectl -n eshop get pods
```

## 🧠 Check yourself
1. A Deployment, a pod and a Service: how do they find each other? (Hint: `app: eshop-backend`)
2. What is the difference between `requests` and `limits`?
3. You change the ConfigMap. Why do new pods start? (Hint: `checksum/config`)
4. What do `maxSurge: 1` and `maxUnavailable: 0` do during an update?

## 💰 Cost
Nothing extra. The pods use the nodes you already pay for.

**Next:** [Phase 8: Load Balancer Controller](08-load-balancer-controller.md)
