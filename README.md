# Clueless

A reverse take on Codenames: the spymaster picks several cards of the grid and a secret word linking them, and the operatives must find that word from a letter pattern. If they run out of attempts, the other team gets one shot at stealing it. This monorepo holds the NestJS API and the React SPA.

It started as a copy of the [codenames](https://github.com/franz-design/codenames) monorepo; the two apps run side by side thanks to shifted ports (database `5112`, API `3005`, SPA `5176`).

## Table of contents

- [Overview](#overview)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Useful commands](#useful-commands)
- [Documentation](#documentation)
- [Continuous integration](#continuous-integration)
- [Deployment](#deployment)

## Overview

Players join with a **pseudo** only (no accounts). Game state is **event-sourced**: each action is persisted, then the API recomputes state and pushes it over WebSocket. Word packs and optional custom words feed the grid.

The secret word stays with its author until it is found or stolen; a word nobody found is never revealed. The host tunes play mode (teams or two-player coop), attempts per clue, difficulty (letters shown in the pattern), minimum cards per clue, and spy rotation in the lobby. A side wins by reaching 40 points. Full rules: [docs/rules.md](docs/rules.md).

See [docs/README.md](docs/README.md) for rules, architecture, and coding guidelines.

## Tech stack

- **API:** NestJS, MikroORM, PostgreSQL, Zod, Socket.IO
- **SPA:** React 19, React Router 7, TanStack Query, TailwindCSS, Socket.IO client
- **Shared:** `@clueless/ui` (Radix / shadcn-style primitives), `@clueless/openapi-generator` (generated types and SDK)

## Project structure

```
apps/api          NestJS REST + WebSocket API
apps/web-spa      React SPA
packages/ui       Shared UI primitives
packages/openapi-generator   OpenAPI client generated from the API
docs/             Living product and engineering docs
project-management/   Tasks, changelog, archived plans
```

## Prerequisites

- [Node.js](https://nodejs.org/) 24.10.0 (see `.nvmrc` and root `package.json` `engines`)
- [pnpm](https://pnpm.io/) 10.5.2
- [Docker](https://www.docker.com/) and Docker Compose (PostgreSQL)

## Installation

1. Clone the repository and install dependencies:

```bash
cd clueless
pnpm install
```

2. Copy environment files:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web-spa/.env.example apps/web-spa/.env
cp packages/openapi-generator/.env.example packages/openapi-generator/.env
```

Align `API_PORT`, `VITE_API_URL`, `VITE_WS_URL`, and `CORS_ORIGINS` so the SPA can reach the API (defaults in the examples: API `3005`, SPA `5176`, PostgreSQL `5112`).

3. Start PostgreSQL:

```bash
pnpm docker:up
```

4. Apply migrations and seed word lists (drops and recreates the schema):

```bash
pnpm --filter=@clueless/api db:migrate:seed
```

Later, after pulling new migrations only:

```bash
pnpm --filter=@clueless/api db:migrate:up
```

5. Start the API and SPA:

```bash
pnpm dev
```

- API: `http://localhost:3005` (OpenAPI UI in development: `http://localhost:3005/api/docs`)
- SPA: `http://localhost:5176`

## Useful commands

### Docker

- `pnpm docker:up` — start PostgreSQL
- `pnpm docker:down` — stop
- `pnpm docker:logs` — follow logs

### Development

- `pnpm dev` — API, SPA, and OpenAPI generator watch (parallel)
- `pnpm build` — build all workspaces
- `pnpm lint` — ESLint
- `pnpm typecheck` — TypeScript across workspaces
- `pnpm generate` — regenerate the OpenAPI client (API must be running)
- `pnpm test` — tests across workspaces

`pnpm install` installs a Husky **pre-push** hook. On `git push` from a terminal it prints a banner, then runs `pnpm lint:fix` and `pnpm test`. Cursor Source Control does not show that output in the terminal (check the Git output channel), and some GUIs skip hooks. If ESLint rewrites files, the push is aborted so you can commit the fixes first. API tests need Docker running (Testcontainers). To skip the hook: `git push --no-verify`.

### Database (API package)

```bash
pnpm --filter=@clueless/api db:migrate:create
pnpm --filter=@clueless/api db:migrate:up
pnpm --filter=@clueless/api db:seed
pnpm --filter=@clueless/api db:migrate:down
pnpm --filter=@clueless/api db:fresh
pnpm --filter=@clueless/api db:fresh:seed
```

## Documentation

| Doc | Purpose |
|-----|---------|
| [docs/README.md](docs/README.md) | Index |
| [docs/rules.md](docs/rules.md) | Table rules as implemented |
| [docs/architecture.md](docs/architecture.md) | Event store, REST, WebSocket |
| [docs/games.md](docs/games.md) | Lobby, play, timers, admin |
| [docs/words.md](docs/words.md) | Packs and custom word pools |
| [docs/player-identification.md](docs/player-identification.md) | Pseudo, `playerId`, `creatorToken` |
| [docs/backend-guidelines.md](docs/backend-guidelines.md) | NestJS conventions |
| [docs/frontend-guidelines.md](docs/frontend-guidelines.md) | SPA conventions |
| [apps/api/README.md](apps/api/README.md) | API setup |
| [apps/web-spa/README.md](apps/web-spa/README.md) | SPA setup |

## Continuous integration

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes and pull requests to `main`: install, lint, build, typecheck, and tests against PostgreSQL 16.

## Deployment

Production runs on a single OVH VPS orchestrated by Dokploy, the same way as Rösti. The Dokploy project **Clueless** (environment `production`) holds three services: PostgreSQL (internal only), `api` (`ghcr.io/<owner>/clueless-api`, container port `3005`) and `web-spa` (`ghcr.io/<owner>/clueless-web-spa`, container port `80`). Images are built by GitHub, never on the VPS.

1. A push to `main` runs `.github/workflows/push-to-ghcr.yml`, which pushes `sha-<short>` images to GHCR. A `v*` tag also publishes version tags and `latest`.
2. `.github/workflows/deploy-on-main.yml` then dispatches `.github/workflows/promote.yml`, which points both Dokploy applications to that tag and redeploys them. Promote can also be run by hand from GitHub Actions to ship (or roll back to) a given tag.
3. Promote reads three secrets on the GitHub Environment `production`: `DOKPLOY_URL`, `DOKPLOY_API_KEY`, and `DOKPLOY_APPLICATIONS` (one `service:applicationId` per line, e.g. `api:abc123` and `web-spa:def456`; the service name must match the image suffix).

Runtime config lives on the Dokploy services, not in the images:

- `api`: `NODE_ENV=production`, `API_PORT=3005`, `DATABASE_*`, `CORS_ORIGINS` (the SPA origin, no trailing slash), optional `API_THROTTLE_*` and `ADMIN_SPECTATOR_TOKEN`.
- `web-spa`: `VITE_API_URL`, `VITE_APP_ORIGIN`, optional `VITE_ADMIN_TOKEN`. The image ships `__VITE_*__` placeholders that `apps/web-spa/docker-entrypoint.sh` replaces at container start, so one image serves any environment. The socket URL is derived from `VITE_API_URL`.

API start runs pending migrations (`db:migrate:up`) then the word-list seeder (`db:seed`, via `prestart`) before listening. The seeder inserts missing categories and labels only; it does not delete words already in the database. Adding a pack is: edit `apps/api/src/seeders/words.seeder.ts` and deploy.
