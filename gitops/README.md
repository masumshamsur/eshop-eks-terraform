# GitOps: what runs in the cluster

| File | What |
|---|---|
| `eshop/values.yaml` | the image tag that must run. The deploy workflow changes it |
| `eshop/templates/namespace.yaml` | the "folder" `eshop` |
| `eshop/templates/configmap.yaml` | settings that are not secret |
| `eshop/templates/external-secret.yaml` | copies the database password from AWS Secrets Manager |
| `eshop/templates/backend-….yaml` | 3 API pods and their fixed name |
| `eshop/templates/frontend-….yaml` | 2 NGINX pods and their fixed name |
| `eshop/templates/ingress.yaml` | routing rules, becomes an ALB |
| `application.yaml.example` | tells Argo CD to follow the folder `eshop/` |

`eshop/` is a Helm chart. To see the finished YAML, with the values of your account:

```bash
./scripts/render-k8s.sh
```

The result is in `rendered/`, which is in `.gitignore`. Guides: [phase 7](../docs/07-kubernetes.md), [phase 9](../docs/09-ingress.md), [phase 10](../docs/10-cicd.md).
