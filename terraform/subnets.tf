# Six subnets: three layers x two Availability Zones.
#
#   public       load balancer (ALB), NAT Gateway       route to the internet: yes
#   private app  EKS worker nodes and pods              outbound only, through the NAT
#   private db   RDS PostgreSQL                         none
#
# count = 2 creates each resource twice: count.index is 0 for the first AZ, 1 for the second.

resource "aws_subnet" "public" {
  count = 2

  vpc_id                  = aws_vpc.this.id
  cidr_block              = var.public_subnet_cidrs[count.index]
  availability_zone       = var.availability_zones[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name = "${local.name}-public-${var.availability_zones[count.index]}"
    # The AWS Load Balancer Controller looks for this tag to decide where an
    # internet-facing ALB may go. No tag, no ALB.
    "kubernetes.io/role/elb" = "1"
  }
}

resource "aws_subnet" "private_app" {
  count = 2

  vpc_id            = aws_vpc.this.id
  cidr_block        = var.private_app_subnet_cidrs[count.index]
  availability_zone = var.availability_zones[count.index]

  tags = {
    Name = "${local.name}-private-app-${var.availability_zones[count.index]}"
    # Same idea, for internal (private) load balancers. Not used yet.
    "kubernetes.io/role/internal-elb" = "1"
  }
}

resource "aws_subnet" "private_db" {
  count = 2

  vpc_id            = aws_vpc.this.id
  cidr_block        = var.private_db_subnet_cidrs[count.index]
  availability_zone = var.availability_zones[count.index]

  tags = { Name = "${local.name}-private-db-${var.availability_zones[count.index]}" }
}
