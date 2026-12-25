# Kubernetes manifests

| File | What |
|---|---|
| `namespace.yaml` | the "folder" `eshop` |
| `configmap.yaml` | settings that are not secret |
| `external-secret.yaml` | copies the database password from AWS Secrets Manager |
| `backend-deployment.yaml`, `backend-service.yaml` | 3 API pods and their fixed name |
| `frontend-deployment.yaml`, `frontend-service.yaml` | 2 NGINX pods and their fixed name |
| `ingress.yaml` | routing rules, becomes an ALB |
| `rbac-deployer.yaml` | what GitHub Actions may do |

**Don't apply these files directly.** They contain placeholders such as `ECR_REGISTRY`. Fill them in first:

```bash
./scripts/render-k8s.sh v1
```

```bash
kubectl apply -f kubernetes/rendered/namespace.yaml && kubectl apply -f kubernetes/rendered/
```

`rendered/` is in `.gitignore`. Guide: [phase 7](../docs/07-kubernetes.md) and [phase 9](../docs/09-ingress.md).
