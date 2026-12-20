# Changelog

Project history, newest first.

## 2026-12-20

- New logo: « cl⌴eless », with the « u » drawn as a red blank with short square edges, plus a favicon of that blank in white on red (`assets/logo*.svg`, `public/favicon.svg` and `favicon.ico`, with a hand-drawn 16 px version). The header shows the logo on its own (the old tilted white card is gone), except on the home page.
- Home page reworked: large logo, tagline, and side-by-side « Créer une partie » (red) and « Rejoindre une partie » buttons. Below them, a dark « Comment on joue » panel walks through three illustrated steps (PLAGE, SOLEIL, GLACE → VACANCES), built from the real `WordCard` and `HintPattern`, and links to the full rules dialog. `WordCard` takes a `size` prop, `GameRulesDialog` an optional `trigger`, and `DEFAULT_GAME_RULES` mirrors the API defaults. The leftover Lonestone meta tags are gone.
- The spy's form is now a dark « Mot secret » panel: it recalls the selected cards, shows the typed word large, then the pattern agents will see (drawn as the logo's blanks) and the points at stake (« +14 pts si trouvé »). `SecretWordForm` takes `selectedWords` instead of `selectedCount`, and `computeCluePoints` (unit-tested) mirrors the API scoring.
- The play scene fits a 13" laptop screen (about 1512 × 735) without scrolling: the spy form is two rows (pattern preview and points moved up beside the selected cards), word cards are 76 px tall instead of 80 on screens under 820 px high, and the turn bar and scene gaps are tighter.
- The guess panel (agents guessing, and the spy watching their clue) matches the spy's form: a dark panel whose header recalls the clue's cards (« pour PLAGE SOLEIL GLACE »), the wrong guesses and the attempts left (or the steal badge in the stealing side's color), with the pattern and a red « Proposer » below. The spy reveals their word by hovering « Votre mot ». `GuessPanel` takes `clueWords`.
- The score gauge shows the target as « OBJECTIF » over a bold number, and the current score as an outlined white pill that rides on the level.
- When a game ends, its creator also gets a « Nouvelle partie » button below the word grid, besides the one in the recap modal.
- Pseudos are capped at 14 characters, in the API (`PSEUDO_MAX_LENGTH`, unit-tested; contract specs now run with the unit tests) and in the create and join forms.
- While the spy picks cards, the turn bar reads « Sélectionnez au moins N cartes » until the minimum is reached, instead of counting down the missing cards.
- Logo refined: in the icon (and favicon), the blank now sits at the bottom of the red tile with an even margin, its bottom corners rounded to follow the tile; the red « u » of the wordmark takes the same rounded shape. Its bottom lines up with the text baseline. All `assets/logo*` files, the app logo and both favicons are regenerated (hand-drawn 16 px kept).

## 2026-12-19

- Secret words need at least 5 letters. Agents can pass. The author sees their word only by hovering it, never in the timeline.
- Scoring is now points (`cards × 2 + min(letters, 12)`); first to 40 wins. Team gauges fill with flying stars.
- Play scene: vertical side-colored gauges with a white surround, and each validated card sends a `+2` of that side’s color along a slower ease-in-out arc. The gauges sit inside the team cards, and the `+2` tokens are small team-colored coins.
- The end-of-game recap opens in a white modal after the gauge fills, and can be reopened from the header.
- Added a two-player cooperative mode: shared score, no steal, spy rotation always on.
- In-game rules panel.
- 2026-12-19 — Score feedback reworked: thicker gauges (dark recessed track, white hatched fill, quarter marks, white score badge with hard shadow). Each `+2` pops over its card (card bounce and outline burst) before flying to the top of the fill. On landing there is a white shockwave, the gauge rises by 2, the badge bounces and a `+N` floats up; the letter bonus arrives last as its own `+N`. The guess panel fits on one row: pattern, Proposer and Passer side by side, with the secret word and wrong guesses on a small line below.
- 2026-12-19 — The spy's form fits on one row (word field and Valider). The selected-card count moved to the turn bar (« Sélectionnez encore N cartes »).
- 2026-12-19 — Fix: in coop, a wrong guess no longer fails the clue right away. The pair gets all `attemptsCount` attempts, as `docs/rules.md` says (covered by an e2e test). A wrong guess now shakes the pattern and flashes it red, the attempts counter bounces and turns red, and the wrong word pops in red before going grey.
- 2026-12-19 — After a wrong guess, the focus goes back to the guess field so the next answer can be typed right away. When a clue is found or stolen, the cards take the winning color one by one, 200 ms apart, each at the moment its `+2` leaves it.
- 2026-12-19 — Lobby reworked. A "next step" line tells each player what to do: pick a team, become spy, wait, or start. The teams sit side by side in cards styled like the in-game ones, with a spy seat that has its own « Devenir espion » button and a « (vous) » marker. The host gets a narrower settings column (Partie / Mots / Timer) with segmented controls and –/+ steppers, a preview of what agents see for each difficulty, and a start button that lists what is still missing. Guests see the settings as one line of chips, in a narrower layout. The start check now lives in `utils/lobby-status.ts` (unit-tested), and `can-start-game.ts` and `spy-designation.tsx` were removed.
- 2026-12-19 — Every clickable control shows the pointer cursor: a base rule covers native buttons, radios, switches, selects and labels, and menu and command items use `cursor-pointer`. « Devenir espion » is now a white chip like « Rejoindre ».
- 2026-12-20 — Lobby settings: only the play mode stays in view. Difficulty, attempts, minimum cards, spy rotation, words and timer move into an « Options » section that is folded by default and shows a one-line summary of the current values when closed.

## 2026-12-13


- Renamed the app to **Clueless**: `@clueless/*` package scope, `clueless_*` localStorage keys (existing browser sessions are dropped), database `clueless` in the env examples, Swagger title, Docker image names, docs. The home page now opens with a short summary of the rules.
- SPA reworked for reverse play: multi-card selection with a secret-word form and pattern preview, guess panel where the word is typed straight into the pattern boxes (attempts left, steal banner, wrong guesses), scores per team, end screen with draws and a recap of found and stolen words, and a lobby panel for the game rules.
- API: host can set the game rules in the lobby (`PATCH /games/:id/creator/rules`), clues take `{ wordIndices, secretWord }`, guesses go through `POST /games/:id/rounds/current/guess`. The secret word is hidden from everyone but its author (and admin spectators) in state, timeline, and WebSocket broadcasts until found or stolen. Select, highlight, and pass endpoints are gone.
- Reverse game engine (`game-core.logic.ts`): clues are several cards plus a secret word, guesses run through `CLUE` / `GUESS` / `STEAL` phases, the game ends once a score cannot be caught up, optional spy rotation. Card colors and the assassin are gone.
- Rewrote `docs/CONTEXT.md`, `docs/rules.md`, and `docs/games.md` for the reverse rules.
- Scaffolded `codenames-reverse` from the `codenames` monorepo: `@codenames-reverse/*` scope, shifted ports (DB `5112`, API `3005`, SPA `5176`), database `codenames_reverse`, migrations reset.
