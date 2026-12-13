# Stage 1: base
FROM node:24.10-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
# Use pnpm version according to our package.json, if not the pnpm store will not be in synced later on, resulting in errors
RUN corepack enable && corepack prepare pnpm@10.5.2 --activate
WORKDIR /app

# Stage 2: Installing deps, building and deploying
FROM base AS builder

COPY . .
# `pnpm deploy` needs inject-workspace-packages; enabling it only here keeps workspace
# symlinks for local dev. Versions stay pinned by the lockfile.
RUN pnpm install --no-frozen-lockfile --config.inject-workspace-packages=true

RUN pnpm --filter {apps/api}... build

# Create a deploy folder with only the required deps
# This respects gitignore in /apps/api, so remember to include your dist folder in the "files" section of your package.json
RUN pnpm deploy --filter="./apps/api" --prod /app/api --config.inject-workspace-packages=true

# Stage 3: Production (Final image)
FROM base AS runner

WORKDIR /app

# Set environment
ENV NODE_ENV=production

COPY --from=builder /app/api/node_modules ./node_modules
COPY --from=builder /app/api/dist ./dist
COPY --from=builder /app/api/package.json ./package.json

# Expose port
EXPOSE 3005

ENV MIKRO_ORM_CLI_USE_TS_NODE=false
ENV MIKRO_ORM_CLI_CONFIG=dist/src/config/mikro-orm.config.js

# Start the application (`prestart` runs the word-list seeder)
CMD ["sh", "-c", "pnpm db:migrate:up && pnpm run start"]
