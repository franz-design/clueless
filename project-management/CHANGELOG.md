# Changelog

Project history, newest first.

## 2026-12-19

- Secret words need at least 5 letters. Agents can pass. The author sees their word only by hovering it, never in the timeline.
- Scoring is now points (`cards × 2 + min(letters, 12)`); first to 40 wins. Team gauges fill with flying stars.
- Play scene: vertical side-colored gauges with a white surround, and each validated card sends a `+2` of that side’s color along a slower ease-in-out arc. The gauges sit inside the team cards, and the `+2` tokens are small team-colored coins.
- The end-of-game recap opens in a white modal after the gauge fills, and can be reopened from the header.
- Added a two-player cooperative mode: shared score, no steal, spy rotation always on.
- In-game rules panel.

## 2026-12-13


- Renamed the app to **Clueless**: `@clueless/*` package scope, `clueless_*` localStorage keys (existing browser sessions are dropped), database `clueless` in the env examples, Swagger title, Docker image names, docs. The home page now opens with a short summary of the rules.
- SPA reworked for reverse play: multi-card selection with a secret-word form and pattern preview, guess panel where the word is typed straight into the pattern boxes (attempts left, steal banner, wrong guesses), scores per team, end screen with draws and a recap of found and stolen words, and a lobby panel for the game rules.
- API: host can set the game rules in the lobby (`PATCH /games/:id/creator/rules`), clues take `{ wordIndices, secretWord }`, guesses go through `POST /games/:id/rounds/current/guess`. The secret word is hidden from everyone but its author (and admin spectators) in state, timeline, and WebSocket broadcasts until found or stolen. Select, highlight, and pass endpoints are gone.
- Reverse game engine (`game-core.logic.ts`): clues are several cards plus a secret word, guesses run through `CLUE` / `GUESS` / `STEAL` phases, the game ends once a score cannot be caught up, optional spy rotation. Card colors and the assassin are gone.
- Rewrote `docs/CONTEXT.md`, `docs/rules.md`, and `docs/games.md` for the reverse rules.
- Scaffolded `codenames-reverse` from the `codenames` monorepo: `@codenames-reverse/*` scope, shifted ports (DB `5112`, API `3005`, SPA `5176`), database `codenames_reverse`, migrations reset.
