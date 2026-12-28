# Phase 12: Customer login with Amazon Cognito

## 🎯 Goal
Customers create an account, log in, order, and see **only their own** orders. The shop gets an HTTPS address.

![Login with Cognito](diagrams/phase-12-cognito-login.svg)

| Part | Job |
|---|---|
| **Cognito** | keeps the accounts and passwords, shows the login page, gives out tokens |
| **CloudFront** | gives the shop an HTTPS address. Cognito only sends people back to HTTPS |
| **Your backend** | checks the token with every order. It never sees a password |

**Two words you need:** *authentication* = who are you? (Cognito) · *authorization* = may you see this order? (your backend)

## 📂 Read first
1. [`cloudfront.tf`](../terraform/cloudfront.tf), [`cognito.tf`](../terraform/cognito.tf)
2. [`middleware/auth.ts`](../app/backend/src/middleware/auth.ts): the check. Then `findOrder` in [`orderService.ts`](../app/backend/src/services/orderService.ts): `WHERE id = $1 AND user_id = $2`
3. [`auth.ts`](../app/frontend/src/auth.ts) in the frontend: the login in two steps
4. [`auth.test.ts`](../app/backend/test/unit/auth.test.ts): all the tokens that must be refused

## 🛠 Build

### 1. Give Terraform the address of the load balancer

```bash
kubectl -n eshop get ingress eshop-ingress -o jsonpath='{.status.loadBalancer.ingress[0].hostname}'; echo
```

Put it in `terraform/terraform.tfvars`, without `http://`:

```hcl
alb_dns_name = "eshop-alb-1234567890.us-east-1.elb.amazonaws.com"
```

```bash
terraform -chdir=terraform apply
```

**4 to add.** CloudFront needs about 5 minutes.

![Phase 12 apply: 4 resources and what each one needs](diagrams/phase-12-terraform-apply.svg)

### 2. Tell the backend
The script reads the new Cognito values from Terraform. They go into the Application, not into Git:

```bash
./scripts/render-k8s.sh && kubectl apply -f rendered/application.yaml
```

Argo CD changes the ConfigMap. That changes the fingerprint `checksum/config`, so Kubernetes starts new backend pods:

```bash
kubectl -n eshop rollout status deployment/eshop-backend
```

### 3. Open the shop with HTTPS

```bash
export SHOP="$(terraform -chdir=terraform output -raw shop_url)"; echo "$SHOP"
```

Open that address. **Log in → Log in or sign up → Sign up.** Cognito sends a code to your email (look in the spam folder too). Then place an order. 🎉

## ✅ Verify

```bash
./scripts/smoke-test.sh "$SHOP"
```

It must say `order without login is refused (401)`.

**Someone else's order:** open one of your orders and copy the address. Open it in a private window, with a second account. You get *Order not found*.

**The accounts:** Cognito console → *User pools* → `eshop-customers` → *Users*. You see emails, and never a password.

**Look at your token** (it is a login, so don't share it): browser → developer tools → *Application* → *Session storage* → `eshop-token`. The middle part is only encoded, not secret. The last part is the signature: change one letter, and the backend refuses it.

## Good to know
- **The old `http://` address still opens the shop,** but the login page tells you to use HTTPS.
- **CloudFront → load balancer is still HTTP.** Fine for a lab. A real shop has its own domain, and a certificate on the load balancer too.
- **Nothing under `/api` is cached.** A cached order could be shown to the wrong person.
- **After one hour** customers log in again. The token is then too old.

## 🧠 Check yourself
1. Why does the backend not ask Cognito about every token?
2. Why does someone else's order give 404, and not "forbidden"?
3. The code of a web page is public. How can the login be safe without a client secret? (Look for PKCE.)

## 💰 Cost
Normally nothing: Cognito is free up to 10,000 users per month, and a lab stays far below CloudFront's free amount.

**Next:** [Phase 13: Test and tear down](13-test-and-teardown.md)
