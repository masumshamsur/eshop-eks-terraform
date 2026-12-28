# Phase 9: Ingress and the load balancer

## 🎯 Goal
The shop is online. One Application Load Balancer (ALB) sends `/api` to the backend and everything else to the frontend.

![Ingress cheatsheet](diagrams/phase-09-ingress-cheatsheet.svg)

## 📂 Read first
- [`ingress.yaml`](../gitops/eshop/templates/ingress.yaml)

## 🛠 Build

```bash
kubectl apply -f rendered/eshop/templates/ingress.yaml
```

Watch until an ADDRESS appears (about 1 minute), then press `Ctrl+C`:

```bash
kubectl -n eshop get ingress eshop-ingress -w
```

The ALB needs 2 to 3 more minutes to start.

The namespace asks for *readiness gates*: a pod counts as ready only when the ALB agrees. Kubernetes adds them when a pod is **created**, and your pods are older than the ALB. So replace them once:

```bash
kubectl -n eshop rollout restart deployment
```

## ✅ Verify

```bash
export SHOP="http://$(kubectl -n eshop get ingress eshop-ingress -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"
```

```bash
./scripts/smoke-test.sh "$SHOP"
```

```bash
echo "$SHOP"
```

Open that address in your browser. 🎉 You can look around and fill the cart. Ordering needs a login, and that comes in [Phase 12](12-login.md).

**See what the controller built.** You never wrote an ALB in Terraform, but here it is: EC2 console → *Load Balancers* → `eshop-alb` → *Listeners and rules*. Then *Target Groups*: the targets are the **IP addresses of your pods**. Compare them with:

```bash
kubectl -n eshop get pods -o wide
```

**Try this:** scale up, and watch the new IP appear in the target group.

```bash
kubectl -n eshop scale deployment eshop-frontend --replicas=3
```

## HTTPS, later
The load balancer has only HTTP. In [Phase 12](12-login.md), CloudFront gives the shop an HTTPS address. When you own a domain, you can also have HTTPS on the load balancer: request a certificate in ACM, use the four commented lines in `ingress.yaml`, and point your domain to the ALB (a Route 53 *alias* record). HTTP then redirects to HTTPS.

## 🧠 Check yourself
1. Follow a request for `/api/products` from the browser to the database. Name every stop.
2. What is the Service for, if the ALB sends traffic straight to the pods?
3. Why does the backend have `healthcheck-path: /api/health`, and not `/`?

## 💰 Cost
The ALB: about $0.60 per day.

**Next:** [Phase 10: CI/CD](10-cicd.md)
