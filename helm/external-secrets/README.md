# External Secrets Operator

Copies the database password from AWS Secrets Manager into a Kubernetes Secret. Explained in [phase 6](../../docs/06-rds-secrets.md).

```bash
helm repo add external-secrets https://charts.external-secrets.io
```

```bash
helm upgrade --install external-secrets external-secrets/external-secrets \
  --version 2.15.0 --namespace external-secrets --create-namespace \
  --values helm/external-secrets/values.yaml --wait
```

**IAM:** role `eshop-eks-external-secrets` (`terraform/secrets-manager.tf`). It may read one secret.

**Check:**

```bash
kubectl -n eshop get externalsecret
```
