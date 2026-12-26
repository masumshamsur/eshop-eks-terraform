# Phase 12. Customer accounts. Cognito stores the passwords and shows the login page, so
# the shop never sees a password.
#
#   1. the browser goes to the Cognito page, the customer logs in there
#   2. Cognito sends the browser back to the shop with a one-time code
#   3. the browser changes the code into a token and sends it with every order
#   4. the backend checks the token (app/backend/src/middleware/auth.ts)

resource "aws_cognito_user_pool" "customers" {
  count          = local.login_enabled ? 1 : 0
  name           = "${local.name}-customers"
  user_pool_tier = "LITE" # the simple login page; free for the first 10,000 users per month

  # Customers log in with their email address, and must prove that it is theirs.
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  password_policy {
    minimum_length    = 12
    require_lowercase = true
    require_uppercase = true
    require_numbers   = true
    require_symbols   = false
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }
}

# "The shop may use this user pool."
resource "aws_cognito_user_pool_client" "shop" {
  count        = local.login_enabled ? 1 : 0
  name         = "${local.name}-web"
  user_pool_id = aws_cognito_user_pool.customers[0].id

  # No secret: everybody can read the code in a browser. The shop uses PKCE instead, a new
  # random value for every login.
  generate_secret                      = false
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["openid", "email"]
  supported_identity_providers         = ["COGNITO"]

  # The only addresses Cognito sends people back to
  callback_urls = ["https://${aws_cloudfront_distribution.shop[0].domain_name}/callback"]
  logout_urls   = ["https://${aws_cloudfront_distribution.shop[0].domain_name}/"]

  # After one hour, customers log in again.
  access_token_validity = 60
  id_token_validity     = 60
  token_validity_units {
    access_token = "minutes"
    id_token     = "minutes"
  }

  prevent_user_existence_errors = "ENABLED" # don't tell strangers which emails have an account
}

# The address of the login page. It must be unique in the whole region, so it uses the
# random part of the user pool ID (us-east-1_AbC123 -> eshop-abc123).
resource "aws_cognito_user_pool_domain" "shop" {
  count        = local.login_enabled ? 1 : 0
  domain       = "${local.name}-${lower(split("_", aws_cognito_user_pool.customers[0].id)[1])}"
  user_pool_id = aws_cognito_user_pool.customers[0].id
}
