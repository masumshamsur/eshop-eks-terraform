#!/usr/bin/env bash
# Builds both images and pushes them to ECR.
#   ./scripts/push-images.sh v1
# A tag can be used only once (the repositories are immutable). Next time: v2, v3, ...
set -euo pipefail
cd "$(dirname "$0")/.."

TAG="${1:?usage: $0 <tag>, for example: $0 v1}"
REGISTRY="$(terraform -chdir=terraform output -raw ecr_registry)"
REGION="$(echo "$REGISTRY" | cut -d. -f4)" # <account>.dkr.ecr.<region>.amazonaws.com

# Docker login with a password that is valid for 12 hours
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY"

for APP in backend frontend; do
  # linux/amd64: the CPU type of the worker nodes. A Mac with Apple Silicon would
  # otherwise build an ARM image, and the pod would fail with "exec format error".
  # --provenance=false: push one plain image per tag, so ECR shows the scan result under the tag.
  docker build --platform linux/amd64 --provenance=false -t "$REGISTRY/eshop-$APP:$TAG" "app/$APP"
  docker push "$REGISTRY/eshop-$APP:$TAG"
done
echo "Pushed eshop-backend:$TAG and eshop-frontend:$TAG"
