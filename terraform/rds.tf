# PostgreSQL, run by Amazon RDS, in the private database subnets.

resource "aws_db_subnet_group" "this" {
  name       = "${local.name}-db"
  subnet_ids = aws_subnet.private_db[*].id
}

resource "aws_db_instance" "this" {
  identifier     = "${local.name}-db"
  engine         = "postgres"
  engine_version = "17" # same major version as docker-compose.yml
  instance_class = var.db_instance_class

  allocated_storage = var.db_allocated_storage
  storage_type      = "gp3"
  storage_encrypted = true

  db_name  = "eshop"
  username = "eshop_admin"

  # RDS invents the password and stores it in Secrets Manager by itself.
  # Nobody types it, and it never appears in Terraform code or state.
  manage_master_user_password = true

  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false
  multi_az               = var.db_multi_az

  backup_retention_period = 1 # days of automatic backups

  # Lab settings, so "terraform destroy" works. For production: take a final snapshot
  # and turn deletion protection on.
  skip_final_snapshot = true
  deletion_protection = false
}
