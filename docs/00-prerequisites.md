# Phase 0: Prerequisites

## 🎯 Goal
The tools are installed, your laptop can talk to AWS, and a budget alert protects you from a surprise bill.

## 🛠 Build

### 1. Tools

| Tool | Version | Check | Install |
|---|---|---|---|
| AWS CLI | 2 | `aws --version` | `brew install awscli` |
| Terraform | 1.10 or newer | `terraform version` | `brew install terraform` |
| kubectl | 1.35, 1.36 or 1.37 | `kubectl version --client` | see below |
| Helm | 3 or newer | `helm version` | `brew install helm` |
| Docker Desktop | recent | `docker version` | docker.com |
| Node.js | 24 or newer | `node --version` | `brew install node` |

**Why does the kubectl version matter?** kubectl may be at most **one minor version** away from the cluster. This cluster runs 1.36.

Plain `brew install kubectl` installs the newest version (1.38 in December 2026), which is too new for this cluster. Install 1.35 and make it the active one:

```bash
brew install kubernetes-cli@1.35
```

```bash
brew unlink kubernetes-cli
```

```bash
brew link --force kubernetes-cli@1.35
```

(If you never installed the newest one, `brew unlink` reports an error. That is fine.)

Then open a **new terminal** and check with `kubectl version --client`.

> Still an old version? Docker Desktop brings its own kubectl in `/usr/local/bin`. `which kubectl` should show `/opt/homebrew/bin/kubectl`. In a terminal that was already open, run `rehash` first.

### 2. AWS login

```bash
aws sts get-caller-identity
```

You see your account number and your name (ARN). Terraform uses this identity, and it later becomes the admin of your cluster. It needs admin rights in your lab account.

### 3. Budget alert (do not skip)
AWS Console → **Billing and Cost Management** → **Budgets** → **Create budget** → *Use a template* → **Monthly cost budget** → for example $30 → your email.

## 🧠 Check yourself
1. Where does Terraform get your AWS login from? Why is there no key in the code?
2. What is the difference between `aws`, `terraform` and `kubectl`?

## 💰 Cost
Nothing yet.

**Next:** [Phase 3](03-application.md) if you want to start for free, or [Phase 1](01-network.md).
