# The door between the VPC and the internet. Used by the ALB (inbound) and the NAT Gateway (outbound).
resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${local.name}-igw" }
}
