# Argo CD

Makes the cluster match Git. Explained in [phase 10](../../docs/10-cicd.md).

```bash
helm repo add argo https://argoproj.github.io/argo-helm
```

```bash
helm upgrade --install argocd argo/argo-cd \
  --version 10.20.14 --namespace argocd --create-namespace \
  --values helm/argocd/values.yaml --wait
```

**What it follows:** `rendered/application.yaml`, made by `scripts/render-k8s.sh` from [`gitops/application.yaml.example`](../../gitops/application.yaml.example).

**IAM:** none. Argo CD only talks to Git and to Kubernetes.

**Check:**

```bash
kubectl -n argocd get application eshop
```
