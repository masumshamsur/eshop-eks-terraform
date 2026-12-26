# syntax=docker/dockerfile:1
# Two stages: the first one has the tools to BUILD, the second one only what is needed to RUN.
# Result: a smaller image with fewer things that can be attacked.

# ---------- 1. Build: TypeScript -> JavaScript ----------
FROM node:24-alpine AS build
WORKDIR /app
# package files first: Docker reuses this layer until they change, so builds stay fast
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---------- 2. Run ----------
FROM node:24-alpine
# Install the latest security updates of Alpine Linux
RUN apk upgrade --no-cache
WORKDIR /app
ENV NODE_ENV=production
# Amazon's certificates, to check that we really talk to RDS (DB_CA_PATH in gitops/eshop/templates/configmap.yaml)
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem ./rds-ca.pem
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY migrations ./migrations
COPY seeds ./seeds

# The "node" user, not root. Written as a number so Kubernetes can check it (runAsNonRoot).
USER 1000:1000
EXPOSE 3000
# For Docker only. Kubernetes uses the probes in gitops/eshop/templates/backend-deployment.yaml instead.
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3000/api/health/ready || exit 1
CMD ["node", "dist/server.js"]
