# Stage 1: base
FROM node:24.10-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
# Use pnpm version according to our package.json, if not the pnpm store will not be in synced later on, resulting in errors
RUN corepack enable && corepack prepare pnpm@10.5.2 --activate
WORKDIR /app

# Stage 2: Installing deps and building
FROM base AS builder

# Bake literal placeholders into the bundle so runtime `-e VITE_*` (Dokploy env)
# can replace them via docker-entrypoint.sh without rebuilding the image.
# Use __VITE_*__ (not %VITE_*%): percent placeholders conflict with Vite HTML env syntax.
# VITE_WS_URL has no placeholder: a constant truthy string would let the bundler drop
# the fallback that derives the socket URL from VITE_API_URL.
ARG VITE_API_URL=__VITE_API_URL__
ARG VITE_APP_ORIGIN=__VITE_APP_ORIGIN__
ARG VITE_ADMIN_TOKEN=__VITE_ADMIN_TOKEN__
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_APP_ORIGIN=${VITE_APP_ORIGIN}
ENV VITE_ADMIN_TOKEN=${VITE_ADMIN_TOKEN}

COPY . .
RUN pnpm install --frozen-lockfile

# Build web-spa and its dependencies
RUN pnpm --filter {apps/web-spa}... build

# Stage 3: Production (Final image with Nginx)
FROM nginx:alpine

# Copy nginx configuration for SPAs (redirect to index.html)
COPY apps/web-spa/nginx.conf /etc/nginx/conf.d/default.conf

# Copy build files to nginx directory
COPY --from=builder /app/apps/web-spa/build/client /usr/share/nginx/html

# Runtime injection: replace __VITE_*__ placeholders in static assets
COPY apps/web-spa/docker-entrypoint.sh /docker-entrypoint.d/99-replace-env.sh
RUN chmod +x /docker-entrypoint.d/99-replace-env.sh

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
