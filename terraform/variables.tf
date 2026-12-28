# ---------- General ----------

variable "region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name, used in tags"
  type        = string
  default     = "dev"
}

# ---------- Network ----------

variable "vpc_cidr" {
  description = "IP range of the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "The two Availability Zones everything is spread over"
  type        = list(string)
  default     = ["us-east-1a", "us-east-1b"]

  validation {
    condition     = length(var.availability_zones) == 2
    error_message = "This project uses exactly 2 Availability Zones."
  }
}

variable "public_subnet_cidrs" {
  description = "Public subnets: load balancer and NAT Gateway"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_app_subnet_cidrs" {
  description = "Private subnets: EKS worker nodes and pods"
  type        = list(string)
  default     = ["10.0.10.0/24", "10.0.20.0/24"]
}

variable "private_db_subnet_cidrs" {
  description = "Private subnets: RDS PostgreSQL"
  type        = list(string)
  default     = ["10.0.21.0/24", "10.0.22.0/24"]
}

variable "single_nat_gateway" {
  description = "true = one NAT Gateway (cheap, but depends on one AZ). false = one per AZ (highly available, double the price)."
  type        = bool
  default     = true
}

# ---------- EKS ----------

variable "cluster_name" {
  description = "Name of the EKS cluster"
  type        = string
  default     = "eshop-eks"
}

variable "kubernetes_version" {
  description = "Kubernetes version. Check support first: aws eks describe-cluster-versions --output table"
  type        = string
  default     = "1.36" # standard support until August 2027 (checked December 2026)
}

variable "allowed_api_cidrs" {
  description = "IP ranges that may reach the Kubernetes API. You still need an AWS login to do anything with it."
  type        = list(string)
  default     = ["0.0.0.0/0"] # lab default; your own IP is safer, see terraform.tfvars.example
}

variable "node_instance_type" {
  description = "EC2 type of the worker nodes"
  type        = string
  default     = "t3.medium"
}

variable "node_desired" {
  description = "How many nodes to start with"
  type        = number
  default     = 2
}

variable "node_min" {
  description = "Minimum number of nodes"
  type        = number
  default     = 2
}

variable "node_max" {
  description = "Maximum number of nodes"
  type        = number
  default     = 3
}

# ---------- Database ----------

variable "db_instance_class" {
  description = "Size of the RDS instance"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "Database storage in GB"
  type        = number
  default     = 20
}

variable "db_multi_az" {
  description = "true = standby copy of the database in the second AZ (double the price)"
  type        = bool
  default     = false
}

# ---------- CI/CD (Phase 10) ----------

variable "github_repo" {
  description = "Your GitHub repository as owner/name. Empty = no GitHub deploy role is created."
  type        = string
  default     = ""

  validation {
    condition     = var.github_repo == "" || can(regex("^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$", var.github_repo))
    error_message = "Use the form owner/name, for example my-user/eshop-eks-terraform."
  }
}

variable "create_github_oidc_provider" {
  description = "An AWS account can have only ONE GitHub OIDC provider. false = reuse the existing one, true = create it."
  type        = bool
  default     = false
}

# ---------- Customer login (Phase 12) ----------

variable "alb_dns_name" {
  description = "Address of the load balancer, without http://. Empty = no CloudFront and no Cognito."
  type        = string
  default     = ""

  validation {
    condition     = var.alb_dns_name == "" || endswith(var.alb_dns_name, ".elb.amazonaws.com")
    error_message = "Use only the address, like eshop-alb-123456.us-east-1.elb.amazonaws.com, without http:// or a slash."
  }
}

# ---------- Monitoring (Phase 11) ----------

variable "enable_monitoring" {
  description = "Install the CloudWatch agent on the cluster, plus dashboard and alarms"
  type        = bool
  default     = false
}

variable "alert_email" {
  description = "Email address for alarms. Empty = alarms show only in the console."
  type        = string
  default     = ""
}
