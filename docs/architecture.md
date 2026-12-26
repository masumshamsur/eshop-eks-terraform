# Architecture diagrams

The big picture is [main-architecture.svg](diagrams/main-architecture.svg). Below are five smaller diagrams, each with one topic.

## 1. Overall AWS architecture

```mermaid
flowchart LR
  user([Browser]) -->|HTTPS| cf[CloudFront]
  cf -->|HTTP| alb
  user -->|log in| cog[Cognito]
  gh[GitHub Actions] -->|push images| ecr[(ECR)]
  gh -->|new image tag| git[(Git)]
  argo -->|reads| git
  argo -->|updates| cp
  subgraph aws[AWS us-east-1]
    cp[EKS control plane<br/>run by AWS]
    ecr
    sm[Secrets Manager]
    cw[CloudWatch]
    subgraph vpc[eshop-vpc]
      alb[ALB<br/>public subnets]
      subgraph app[private app subnets]
        fe[Frontend pods]
        be[Backend pods]
        argo[Argo CD]
      end
      rds[(RDS PostgreSQL<br/>private db subnets)]
    end
  end
  alb -->|"/*"| fe
  alb -->|"/api/*"| be
  be --> rds
  cp -.->|schedules| app
  ecr -.->|images| app
  sm -.->|DB password| be
  app -.->|logs, metrics| cw
```

## 2. VPC networking

```mermaid
flowchart TB
  net((Internet)) <--> igw[Internet Gateway]
  subgraph vpc[eshop-vpc 10.0.0.0/16]
    igw
    subgraph pub[Public: route to the Internet Gateway]
      pa[10.0.1.0/24<br/>us-east-1a<br/>ALB, NAT Gateway]
      pb[10.0.2.0/24<br/>us-east-1b<br/>ALB]
    end
    subgraph priv[Private app: route to the NAT Gateway]
      aa[10.0.10.0/24<br/>us-east-1a<br/>node, pods]
      ab[10.0.20.0/24<br/>us-east-1b<br/>node, pods]
    end
    subgraph db[Private db: no route to the internet]
      da[10.0.21.0/24<br/>us-east-1a<br/>RDS]
      dbb[10.0.22.0/24<br/>us-east-1b<br/>RDS standby, optional]
    end
  end
  igw <--> pa & pb
  aa & ab -->|outbound only| pa
  aa & ab -->|port 5432| da
```

## 3. EKS

```mermaid
flowchart TB
  you[You: kubectl, helm] --> api
  subgraph awsside[Run by AWS, outside your VPC]
    api[API server] --- etcd[(etcd)]
    api --- sched[Scheduler]
  end
  subgraph nodes[Your worker nodes, private subnets]
    subgraph ns1[namespace eshop]
      fe[eshop-frontend x2]
      be[eshop-backend x3]
    end
    subgraph ns2[namespace kube-system]
      lbc[AWS Load Balancer Controller x2]
      core[CoreDNS, VPC CNI, kube-proxy, Pod Identity agent]
    end
    subgraph ns4[namespace argocd]
      argo[Argo CD]
    end
    subgraph ns3[namespace external-secrets]
      eso[External Secrets Operator]
    end
  end
  api -.->|starts pods| nodes
  argo -->|makes it match Git| api
  lbc -->|IAM role| elb[AWS load balancer API]
  eso -->|IAM role| sm[Secrets Manager]
```

## 4. Application request flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant C as Cognito
  participant A as CloudFront + ALB
  participant F as Frontend pod
  participant K as Backend pod
  participant D as RDS PostgreSQL
  B->>A: GET /
  A->>F: rule /* (straight to the pod IP)
  F-->>B: HTML, CSS, JavaScript
  B->>C: log in
  C-->>B: token
  B->>A: POST /api/orders + token (ids and quantities, no prices)
  A->>K: rule /api*
  K->>K: is the token real?
  K->>D: BEGIN, read prices, save order, lower stock, COMMIT
  D-->>K: saved
  K-->>B: 201 with the order and the real total
```

The answers also go back through the ALB and CloudFront. The Load Balancer Controller is not in this picture, because no traffic goes through it.

## 5. CI/CD and GitOps

```mermaid
flowchart LR
  push[git push to main] --> ci[Lint, tests,<br/>build, validate]
  ci --> oidc[Log in to AWS<br/>with OIDC]
  oidc --> build[Build 2 images,<br/>tag = commit]
  build --> ecr[(Push to ECR)]
  ecr --> git[New tag in Git<br/>values.yaml]
  git -.->|Argo CD reads it| argo[Argo CD updates<br/>the Deployments]
  argo --> ok{Pods ready?}
  ok -->|yes| done[Synced, Healthy]
  ok -->|no| old[Old pods keep running,<br/>you: git revert]
```
