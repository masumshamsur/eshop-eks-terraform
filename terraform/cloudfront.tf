# Phase 12. Gives the shop an HTTPS address without your own domain.
#
#   browser --HTTPS--> CloudFront (xxxx.cloudfront.net) --HTTP--> load balancer --> pods
#
# Why: Cognito sends customers back only to an HTTPS address.
#
# Nothing here is created until you set alb_dns_name in terraform.tfvars. It is a variable, not
# a lookup, because the load balancer is already gone when you run "terraform destroy".
locals {
  login_enabled = var.alb_dns_name != ""
}

# Ready-made rules from AWS
data "aws_cloudfront_cache_policy" "off" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_cache_policy" "on" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_origin_request_policy" "all_viewer" {
  name = "Managed-AllViewerExceptHostHeader"
}

resource "aws_cloudfront_distribution" "shop" {
  count       = local.login_enabled ? 1 : 0
  comment     = local.name
  enabled     = true
  price_class = "PriceClass_100" # only the cheapest locations: North America and Europe

  origin {
    origin_id   = "alb"
    domain_name = var.alb_dns_name

    custom_origin_config {
      origin_protocol_policy = "http-only" # the load balancer has no certificate (lab only)
      http_port              = 80
      https_port             = 443
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  # Everything, also /api: never keep a copy. Otherwise one customer could get another
  # customer's order.
  default_cache_behavior {
    target_origin_id         = "alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = data.aws_cloudfront_cache_policy.off.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer.id # passes on the login token
    compress                 = true
  }

  # Only the JavaScript and CSS files. Their names change with every build.
  ordered_cache_behavior {
    path_pattern           = "/assets/*"
    target_origin_id       = "alb"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    cache_policy_id        = data.aws_cloudfront_cache_policy.on.id
    compress               = true
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true # AWS's own certificate for *.cloudfront.net
  }
}
