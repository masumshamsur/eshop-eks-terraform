#!/usr/bin/env bash
# Fills in the values of YOUR account (from Terraform) and writes to rendered/:
#   rendered/eshop/templates/*.yaml   the app, as plain Kubernetes YAML (Phases 7 and 9)
#   rendered/application.yaml         the Argo CD Application (Phase 10)
#
#   ./scripts/render-k8s.sh           uses the image tag in gitops/eshop/values.yaml
#   ./scripts/render-k8s.sh v2        uses another tag
# Nothing is sent to the cluster. Look at the result, then use kubectl apply.
set -euo pipefail
cd "$(dirname "$0")/.."

OUTPUTS="$(terraform -chdir=terraform output -json)"
out() { # out <name>: one Terraform output, or nothing if it does not exist yet
  python3 -c 'import json,sys; print((json.load(sys.stdin).get(sys.argv[1]) or {}).get("value") or "")' "$1" <<< "$OUTPUTS"
}
need() { # like out, but stops when the value is missing
  local value; value="$(out "$1")"
  [[ -n "$value" ]] || { echo "Terraform output '$1' is empty. Did you finish Phases 5 and 6?" >&2; exit 1; }
  echo "$value"
}

ECR_REGISTRY="$(need ecr_registry)"
AWS_REGION="$(need region)"
DB_HOST="$(need db_host)"
DB_SECRET_ARN="$(need db_secret_arn)"
COGNITO_USER_POOL_ID="$(out cognito_user_pool_id)" # empty until Phase 12
COGNITO_CLIENT_ID="$(out cognito_client_id)"
COGNITO_DOMAIN="$(out cognito_domain)"
GITHUB_REPO="$(out github_repo)" # empty until Phase 10

rm -rf rendered
helm template eshop gitops/eshop --output-dir rendered \
  --set-string "registry=$ECR_REGISTRY,region=$AWS_REGION" \
  --set-string "db.host=$DB_HOST,db.secretArn=$DB_SECRET_ARN" \
  --set-string "cognito.userPoolId=$COGNITO_USER_POOL_ID,cognito.clientId=$COGNITO_CLIENT_ID,cognito.domain=$COGNITO_DOMAIN" \
  ${1:+--set-string "image.tag=$1"} > /dev/null
echo "Written: rendered/eshop/templates/ (the app)"

if [[ -n "$GITHUB_REPO" ]]; then
  sed -e "s|GITHUB_REPO|$GITHUB_REPO|" \
      -e "s|\"ECR_REGISTRY\"|\"$ECR_REGISTRY\"|" \
      -e "s|\"AWS_REGION\"|\"$AWS_REGION\"|" \
      -e "s|\"DB_HOST\"|\"$DB_HOST\"|" \
      -e "s|\"DB_SECRET_ARN\"|\"$DB_SECRET_ARN\"|" \
      -e "s|\"COGNITO_USER_POOL_ID\"|\"$COGNITO_USER_POOL_ID\"|" \
      -e "s|\"COGNITO_CLIENT_ID\"|\"$COGNITO_CLIENT_ID\"|" \
      -e "s|\"COGNITO_DOMAIN\"|\"$COGNITO_DOMAIN\"|" \
      gitops/application.yaml.example > rendered/application.yaml
  echo "Written: rendered/application.yaml (for Argo CD)"
fi
