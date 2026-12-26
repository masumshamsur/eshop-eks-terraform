# syntax=docker/dockerfile:1

# ---------- 1. Build: React + TypeScript -> plain HTML, CSS and JavaScript ----------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- 2. Run: NGINX with only the built files ----------
# The "unprivileged" NGINX image runs as user 101, not root.
FROM public.ecr.aws/nginx/nginx-unprivileged:1.30.9-alpine
# Install the latest security updates of Alpine Linux. This needs root; the app itself does not.
USER root
RUN apk upgrade --no-cache
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

USER 101:101
EXPOSE 8080
# For Docker only. Kubernetes uses the probes in gitops/eshop/templates/frontend-deployment.yaml instead.
HEALTHCHECK --interval=10s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
