# Phase 11. Everything here is created only when enable_monitoring = true.
#
# The add-on runs two agents on every node:
#   cloudwatch-agent  CPU / memory of nodes and pods  -> CloudWatch metrics ("ContainerInsights")
#   fluent-bit        everything your containers log  -> CloudWatch Logs
locals {
  monitoring = var.enable_monitoring ? 1 : 0
  log_prefix = "/aws/containerinsights/${var.cluster_name}"
}

# ---------- Agents ----------
# Created before the agents start, so logs are deleted after 7 days instead of kept forever.
resource "aws_cloudwatch_log_group" "containers" {
  for_each          = var.enable_monitoring ? toset(["application", "dataplane", "host", "performance"]) : toset([])
  name              = "${local.log_prefix}/${each.value}"
  retention_in_days = 7
}

resource "aws_iam_role" "cloudwatch_agent" {
  count              = local.monitoring
  name               = "${var.cluster_name}-cloudwatch-agent"
  assume_role_policy = data.aws_iam_policy_document.pod_identity_trust.json
}

resource "aws_iam_role_policy_attachment" "cloudwatch_agent" {
  count      = local.monitoring
  role       = aws_iam_role.cloudwatch_agent[0].name
  policy_arn = "arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy"
}

resource "aws_eks_addon" "cloudwatch" {
  count        = local.monitoring
  cluster_name = aws_eks_cluster.this.name
  addon_name   = "amazon-cloudwatch-observability"

  # Application Signals (tracing) is on by default. We don't need it, so save the cost.
  configuration_values = jsonencode({
    applicationSignals = { enabled = false }
  })

  pod_identity_association {
    service_account = "cloudwatch-agent"
    role_arn        = aws_iam_role.cloudwatch_agent[0].arn
  }

  depends_on = [
    aws_eks_addon.this,
    aws_iam_role_policy_attachment.cloudwatch_agent,
    aws_cloudwatch_log_group.containers,
  ]
}

# ---------- Alarms ----------
resource "aws_sns_topic" "alerts" {
  count = local.monitoring
  name  = "${local.name}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  count     = var.enable_monitoring && var.alert_email != "" ? 1 : 0
  topic_arn = aws_sns_topic.alerts[0].arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "node" {
  for_each = var.enable_monitoring ? {
    cpu    = "node_cpu_utilization"
    memory = "node_memory_utilization"
  } : {}

  alarm_name          = "${local.name}-node-${each.key}-high"
  alarm_description   = "Worker nodes: average ${each.key} above 80% for 10 minutes"
  namespace           = "ContainerInsights"
  metric_name         = each.value
  dimensions          = { ClusterName = var.cluster_name }
  statistic           = "Average"
  period              = 300
  evaluation_periods  = 2
  threshold           = 80
  comparison_operator = "GreaterThanThreshold"
  alarm_actions       = [aws_sns_topic.alerts[0].arn]
}

# The ALB is made by the Load Balancer Controller, not by Terraform, so we look it up.
# If there is no ALB (yet, or any more) the list is empty and the alarm is skipped.
data "aws_lbs" "eshop" {
  count = local.monitoring
  tags = {
    "elbv2.k8s.aws/cluster" = var.cluster_name
  }
}

locals {
  alb_arns = var.enable_monitoring ? tolist(data.aws_lbs.eshop[0].arns) : []
}

resource "aws_cloudwatch_metric_alarm" "alb_5xx" {
  count = length(local.alb_arns) > 0 ? 1 : 0

  alarm_name          = "${local.name}-alb-5xx"
  alarm_description   = "More than 10 server errors from the app in 5 minutes"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "HTTPCode_Target_5XX_Count"
  dimensions          = { LoadBalancer = split(":loadbalancer/", local.alb_arns[0])[1] }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 10
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts[0].arn]
}

# ---------- Dashboard: one row per tier ----------
# SEARCH(...) finds the ALB metrics by name, so the dashboard keeps working when the ALB is re-created.
# No quotes around the ALB name: quotes mean "exactly this", but the full name is app/eshop-alb/<id>.
resource "aws_cloudwatch_dashboard" "this" {
  count          = local.monitoring
  dashboard_name = local.name

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric", x = 0, y = 0, width = 12, height = 6
        properties = {
          title  = "Load balancer: requests and errors"
          region = var.region
          period = 60
          metrics = [
            for m in ["RequestCount", "HTTPCode_Target_4XX_Count", "HTTPCode_Target_5XX_Count", "HTTPCode_ELB_5XX_Count"] :
            [{ expression = "SEARCH('{AWS/ApplicationELB,LoadBalancer} MetricName=\"${m}\" LoadBalancer=${local.name}-alb', 'Sum', 60)", label = m }]
          ]
        }
      },
      {
        type = "metric", x = 12, y = 0, width = 12, height = 6
        properties = {
          title  = "Load balancer: response time p95 (seconds)"
          region = var.region
          period = 60
          metrics = [
            [{ expression = "SEARCH('{AWS/ApplicationELB,LoadBalancer} MetricName=\"TargetResponseTime\" LoadBalancer=${local.name}-alb', 'p95', 60)", label = "p95" }]
          ]
        }
      },
      {
        type = "metric", x = 0, y = 6, width = 12, height = 6
        properties = {
          title  = "Pods: CPU and memory, % of their limit"
          region = var.region
          stat   = "Average"
          period = 60
          # concat, not flatten: flatten would also unpack the inner lists, and CloudWatch refuses that.
          metrics = concat([
            for app in ["eshop-frontend", "eshop-backend"] : [
              ["ContainerInsights", "pod_cpu_utilization_over_pod_limit", "ClusterName", var.cluster_name, "Namespace", local.app_namespace, "PodName", app, { label = "${app} CPU" }],
              ["ContainerInsights", "pod_memory_utilization_over_pod_limit", "ClusterName", var.cluster_name, "Namespace", local.app_namespace, "PodName", app, { label = "${app} memory" }],
            ]
          ]...)
        }
      },
      {
        type = "metric", x = 12, y = 6, width = 12, height = 6
        properties = {
          title  = "Nodes: CPU and memory %"
          region = var.region
          stat   = "Average"
          period = 60
          metrics = [
            ["ContainerInsights", "node_cpu_utilization", "ClusterName", var.cluster_name],
            ["ContainerInsights", "node_memory_utilization", "ClusterName", var.cluster_name],
          ]
        }
      },
      {
        type = "metric", x = 0, y = 12, width = 12, height = 6
        properties = {
          title  = "Database: CPU % and connections"
          region = var.region
          period = 60
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", aws_db_instance.this.identifier, { stat = "Average" }],
            ["AWS/RDS", "DatabaseConnections", "DBInstanceIdentifier", aws_db_instance.this.identifier, { stat = "Maximum", yAxis = "right" }],
          ]
        }
      },
      {
        type = "log", x = 12, y = 12, width = 12, height = 6
        properties = {
          title  = "Backend: latest errors"
          region = var.region
          view   = "table"
          query  = "SOURCE '${local.log_prefix}/application' | fields @timestamp, log_processed.msg, log_processed.err.message | filter kubernetes.container_name = 'backend' and log_processed.level = 'error' | sort @timestamp desc | limit 20"
        }
      },
    ]
  })
}
