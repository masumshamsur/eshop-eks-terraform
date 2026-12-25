#!/usr/bin/env bash
# Copies kubernetes/*.yaml to kubernetes/rendered/ and fills in the values of YOUR account:
# image address, database address and the name of the database secret.
#   ./scripts/render-k8s.sh v1
# Nothing is sent to the cluster. Look at the result, then use kubectl apply.
set -euo pipefail
cd "$(dirname "$0")/.."

TAG="${1:?usage: $0 <image tag>, for example: $0 v1}"
REGISTRY="$(terraform -chdir=terraform output -raw ecr_registry)"
DB_HOST="$(terraform -chdir=terraform output -raw db_host)"
DB_SECRET_ARN="$(terraform -chdir=terraform output -raw db_secret_arn)"

mkdir -p kubernetes/rendered
for FILE in kubernetes/*.yaml; do
  sed -e "s|ECR_REGISTRY|$REGISTRY|g" \
      -e "s|IMAGE_TAG|$TAG|g" \
      -e "s|DB_HOST_VALUE|$DB_HOST|g" \
      -e "s|DB_SECRET_ARN|$DB_SECRET_ARN|g" \
      "$FILE" > "kubernetes/rendered/$(basename "$FILE")"
done
echo "Written to kubernetes/rendered/ (image tag $TAG)"
