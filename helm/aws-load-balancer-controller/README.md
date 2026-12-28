# AWS Load Balancer Controller

Builds an Application Load Balancer from `gitops/eshop/templates/ingress.yaml`. Explained in [phase 8](../../docs/08-load-balancer-controller.md).

**Install** (from the project folder):

```bash
helm repo add eks https://aws.github.io/eks-charts && helm repo update eks
```

```bash
helm upgrade --install aws-load-balancer-controller eks/aws-load-balancer-controller \
  --version 3.8.0 --namespace kube-system \
  --values helm/aws-load-balancer-controller/values.yaml \
  --set vpcId="$(terraform -chdir=terraform output -raw vpc_id)" --wait
```

**IAM:** Terraform makes the role `eshop-eks-lb-controller` and connects it, with EKS Pod Identity, to the ServiceAccount `aws-load-balancer-controller` in `kube-system` (`terraform/iam.tf`). No annotation needed.

**Check:**

```bash
kubectl -n kube-system get deployment aws-load-balancer-controller
```

```bash
aws eks list-pod-identity-associations --cluster-name eshop-eks --output table
```

**Upgrade:** change `--version`, and replace the policy file in `terraform/policies/` with the one from the same release. Helm does not upgrade CRDs, so read the release notes too.
