# Diagrams

The name starts with the phase the diagram belongs to: `phase-<number>-<topic>`. Each one exists as SVG (sharp when you zoom in) and PNG (easy to share).

| Phase | Diagram | Shows | Guide |
|---|---|---|---|
| All | [main-architecture](main-architecture.svg) | The whole project | [Roadmap](../README.md) |
| All | [main-terraform-applies](main-terraform-applies.svg) | The six applies and what each one needs from the others | [Roadmap](../README.md) |
| 1 | [phase-01-terraform-apply](phase-01-terraform-apply.svg) | The 23 network resources and their order | [Phase 1](../01-network.md) |
| 2 | [phase-02-eks-cluster](phase-02-eks-cluster.svg) | Control plane, nodes, add-ons | [Phase 2](../02-eks-cluster.md) |
| 2 | [phase-02-iam-roles](phase-02-iam-roles.svg) | Who may do what (`iam.tf`) | [Phase 2](../02-eks-cluster.md) |
| 2 | [phase-02-terraform-apply](phase-02-terraform-apply.svg) | The 17 cluster resources and their order | [Phase 2](../02-eks-cluster.md) |
| 5 | [phase-05-terraform-apply](phase-05-terraform-apply.svg) | The 4 image registry resources and their order | [Phase 5](../05-ecr.md) |
| 6 | [phase-06-security-groups](phase-06-security-groups.svg) | Who may connect to whom (`security-groups.tf`) | [Phase 6](../06-rds-secrets.md) |
| 6 | [phase-06-secrets-manager](phase-06-secrets-manager.svg) | How the database password reaches the backend (`secrets-manager.tf`) | [Phase 6](../06-rds-secrets.md) |
| 6 | [phase-06-terraform-apply](phase-06-terraform-apply.svg) | The 7 database resources and their order | [Phase 6](../06-rds-secrets.md) |
| 9 | [phase-09-ingress-cheatsheet](phase-09-ingress-cheatsheet.svg) | How a request reaches a pod | [Phase 9](../09-ingress.md) |
| 10 | [phase-10-terraform-apply](phase-10-terraform-apply.svg) | The 3 resources that let GitHub deploy, and their order | [Phase 10](../10-cicd.md) |
| 10 | [phase-10-ci-workflow](phase-10-ci-workflow.svg) | How GitHub checks every change (`ci.yml`) | [Phase 10](../10-cicd.md) |
| 10 | [phase-10-deploy-workflow](phase-10-deploy-workflow.svg) | How a new version reaches the live shop (`deploy.yml`) | [Phase 10](../10-cicd.md) |
| 11 | [phase-11-terraform-apply](phase-11-terraform-apply.svg) | The 13 monitoring resources and their order | [Phase 11](../11-monitoring.md) |
