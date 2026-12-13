# Games

Behavior of a Clueless session: lobby, round, timers, chat, and optional admin watch. Table rules: [rules.md](./rules.md). Identity: [player-identification.md](./player-identification.md).

## Status

Computed `status`: `LOBBY` → `PLAYING` → `FINISHED`. **Restart** (`POST /api/games/:id/restart`) returns the same players to a new lobby-style flow and increments rounds on the next start.

## Create and join

**Create** `POST /api/games`

```json
{ "pseudo": "Alice", "isPublic": false, "maxPlayers": 8 }
```

`isPublic` and `maxPlayers` (4–16) are optional. Response includes `game`, `creatorToken`, `playerId`, and `gameState`.

**Join** `POST /api/games/:id/join` with `{ "pseudo": "Bob" }` → `playerId` + `gameState`.

**Public list** `GET /api/games/public` for the home page.

SPA routes: `/` (home), `/games/new`, `/games/join`, `/games/:gameId/join` (link), `/games/:gameId` (lobby + play).

## Lobby

Players pick a **side** (`PATCH /api/games/:id/players/me/side`). They can designate themselves **spymaster** (`PATCH .../players/me/spy`). The host can designate another player (`PATCH .../players/:playerId/spy` + `creatorToken`), **shuffle** teams, **kick**, and set **timer** and **rules** settings (`PATCH .../creator/rules`: `attemptsCount`, `difficulty`, `minCardsPerClue`, `spyRotation`; see [rules.md](./rules.md)).

The SPA enables start when each side has ≥1 player and a spymaster (`canStartGame`). The API `POST /api/games/:id/rounds/start` is allowed for any non-spectator `playerId` while no round is in progress.

Start body (all optional):

- `wordCount` (default 25)
- `wordCategorySlug` / `wordCategorySlugs`
- `customWords`
- `timerSettings` (host `creatorToken` + enabled + duration)

See [words.md](./words.md).

Late joiners during `PLAYING` can be assigned a side by the host (`PATCH .../creator/players/:playerId/side`).

## Play

| Action | HTTP | Who |
|--------|------|-----|
| Give clue | `POST .../rounds/current/clue` (`{ wordIndices, secretWord }`) | Current-side spymaster, phase `CLUE` |
| Guess | `POST .../rounds/current/guess` (`{ guess }`) | Current-side operative in `GUESS`; any opposite-side player in `STEAL` |
| Leave | `DELETE .../leave` | Player |
| Chat | `POST .../chat` | Player (body `{ "content": "..." }`, max 500) |
| Timeline | `GET .../timeline` | Paginated events + chat |

Everyone sees `validatedCards`, `scores`, `phase`, and the current clue’s `wordIndices` and hint `pattern`. The secret word is stripped from `game:state` and from the timeline for everyone but its author, until the clue is found or stolen. A failed clue keeps it hidden for good. A guess is rejected if the phase changed in the meantime (concurrent guesses).

After each mutation the room receives `game:state`. Chat and events also produce `game:timeline-item`.

## Turn timer

Host sets `{ isEnabled, durationSeconds }` (60–3600) in the lobby or on start. When enabled, `turnStartedAt` is set on round start and on every phase change. If the deadline passes, the server treats it as a failure of the current phase (see [rules.md](./rules.md#turn-timer)).

## Admin spectator

Disabled unless `ADMIN_SPECTATOR_TOKEN` is set on the API (SPA: `VITE_ADMIN_TOKEN`, plus `localStorage` key `adminToken`).

- UI: `/games/__admin/ongoing`
- `GET /api/games/admin/ongoing` with header `X-Admin-Token`
- `POST /api/games/:id/admin/watch` returns a spectator `playerId` (cannot mutate)
- `POST /api/games/:id/admin/unwatch` with `X-Player-Id`

Disconnecting the socket unregisters that spectator session.

## Stale games

A scheduled job in the API cleans up stale games (see `stale-games-cleanup.scheduler.ts`). Treat leftover empty/old rows as expected, not as player-facing history.
