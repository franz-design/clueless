# Clueless domain

Vocabulary used in code, APIs, and product docs. Prefer these terms over near-synonyms.

## Language

**Game**:
A session players join, from lobby through finished (and optional restart). Identified by `gameId`.
_Avoid_: Match, room (except WebSocket room `game:{gameId}`)

**Round**:
One grid of words shared by both sides, plus a snapshot of the **game rules**. Created on start; clues, guesses, and turns are events on that round.
_Avoid_: Board as a persisted entity (the board is the round `words`)

**Game state**:
Derived snapshot replayed from events (`LOBBY` | `PLAYING` | `FINISHED`). Not stored as a row of mutable fields.
_Avoid_: “Current game document” as source of truth

**Event**:
An immutable `GameEvent` (`eventType` + JSON `payload`). The event store is the source of truth.
_Avoid_: Command log, audit-only trail

**Player**:
Someone in the game, identified by `playerId` (UUID) and a display **pseudo**.
_Avoid_: User, account, member

**Creator / host**:
The player who created the game. Holds a secret `creatorToken` for host-only HTTP actions (kick, shuffle, designate spies, timer and rules settings, assign a late joiner to a side).
_Avoid_: Admin (that word is reserved for spectator ops)

**Side**:
`red` or `blue` in teams mode, `coop` in cooperative mode.
_Avoid_: Team color names other than red/blue

**Spymaster**:
The player on a side with `isSpy`. Picks the cards and the **secret word** of a **clue**. With **spy rotation**, the role moves to the next player of the side after each of its turns.
_Avoid_: Spy (except API paths that still say `spy`)

**Operative**:
A non-spymaster player. Tries to find the secret word from the selected cards and the **hint pattern**.
_Avoid_: Agent in new copy (the UI may still say Agent)

**Secret word**:
The single word (letters and hyphens, at least 5 letters) a spymaster links to the selected cards. Never a grid label (case- and accent-insensitive). Only its author sees it, and only by hovering it in the play panel, until it is found or stolen; a failed clue keeps it hidden forever. It never appears in the author’s timeline.
_Avoid_: Answer, solution

**Clue**:
The selected card indices plus the secret word. Needs at least `minCardsPerClue` available cards.
_Avoid_: Hint (reserved for the hint pattern)

**Hint pattern**:
What guessers see of the secret word: its length, its hyphens, and the letters revealed by the **difficulty** (e.g. `b_________e`).

**Difficulty**:
`easy` (first and last letters shown), `medium` (first letter), `hard` (no letter).

**Phase**:
Step of the current turn: `CLUE` (spymaster picks), `GUESS` (operatives of the current side guess), `STEAL` (the opposite side gets one attempt).

**Guess**:
One word proposed by a player during `GUESS` or `STEAL`. Compared to the secret word case- and accent-insensitively.

**Steal**:
The single attempt given to the opposite side, spymaster included, after the guessing side runs out of attempts or passes. Absent in cooperative mode.

**Pass**:
An operative (or a stealing player) giving up the remaining attempts of the current guess or steal.

**Validated card**:
A card won through a found or stolen clue. It takes that side’s color and leaves the pool of available cards.
_Avoid_: Revealed card

**Score**:
Points from found or stolen clues: `cardCount × 2 + min(letterCount, 12)`. First to 40 wins. In coop the pair shares one score.
_Avoid_: Card count as the win condition

**Play mode**:
`teams` (red versus blue, steal allowed) or `coop` (two players, shared score, no steal, spy rotation always on).

**Game rules**:
Host lobby settings snapshotted on round start: `playMode`, `attemptsCount` (1–5), `difficulty`, `minCardsPerClue`, `spyRotation`.

**Word pack**:
A category slug used when drawing labels (`base`, artist packs, `films-series`, virtual `music-artists-mixed`).
_Avoid_: Dictionary, lexicon

**Custom word pool**:
Host-supplied labels sent when starting a round; stored on the client (`localStorage`), not as a server word list.

**Creator token**:
UUID returned only on create. Sent in the body of host-only routes.
_Avoid_: Session cookie, JWT for players

**Admin spectator**:
Optional ops mode (`ADMIN_SPECTATOR_TOKEN` / `VITE_ADMIN_TOKEN`). Watches a game without mutating it.
_Avoid_: Superuser player
