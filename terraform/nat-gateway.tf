# The NAT Gateway lets private nodes reach the internet (to pull images, call AWS APIs)
# while nobody on the internet can reach them.
#
# One NAT Gateway is enough for a lab, but it lives in ONE Availability Zone: if that AZ
# fails, nodes in the other AZ also lose outbound internet. Set single_nat_gateway = false
# to get one per AZ (about $1.10/day more).
locals {
  nat_count = var.single_nat_gateway ? 1 : 2
}

resource "aws_eip" "nat" {
  count  = local.nat_count
  domain = "vpc"
  tags   = { Name = "${local.name}-nat-${var.availability_zones[count.index]}" }
}

resource "aws_nat_gateway" "this" {
  count = local.nat_count

  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id # a NAT Gateway sits in a PUBLIC subnet

  tags       = { Name = "${local.name}-nat-${var.availability_zones[count.index]}" }
  depends_on = [aws_internet_gateway.this]
}
