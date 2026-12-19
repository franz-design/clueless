# Clueless — rules

Two sides (**red** and **blue**) share one word grid. Each side has a **spymaster** and **operatives**. Unlike Codenames, cards have no hidden color: the spymaster picks several cards and a **secret word** that links them, and operatives must find that word.

A **cooperative** mode also exists: two players share one score, take turns as spymaster, and never steal.

## Setup

- Teams mode: players split into red and blue. Each side needs at least one player and one spymaster before the game can start.
- Coop mode: exactly two players, one of them spymaster. Spy rotation is always on.
- Default grid: **25** words (5×5), all available.
- Teams mode, odd round order: red starts. Even order: blue starts. Coop: the pair always plays.
- The host sets the **game rules** in the lobby; they are frozen when the round starts:

| Setting | Values | Default |
|---------|--------|---------|
| `playMode` | `teams`, `coop` | `teams` |
| `attemptsCount` | 1–5 | 3 |
| `difficulty` | `easy`, `medium`, `hard` | `medium` |
| `minCardsPerClue` | ≥ 2 | 2 |
| `spyRotation` | on / off (always on in coop) | off |

## Spymaster turn (`CLUE`)

The current spymaster selects **N available cards** (N ≥ `minCardsPerClue`) and types a **secret word**:

- One word, letters and hyphens only.
- At least **5 letters** (hyphens do not count).
- It must not match a grid label. Comparison ignores case and accents.

## Guessing (`GUESS`)

Operatives see the selected cards and the **hint pattern**: the number of letters, the hyphens, and letters depending on the difficulty.

| Difficulty | Letters shown |
|------------|---------------|
| Easy | First and last |
| Medium | First |
| Hard | None |

They have `attemptsCount` attempts. Any operative of the side may submit a guess. An operative may also **pass**, which spends the remaining attempts.

- **Found**: the N cards become **validated**. Points are awarded (see Score). The word is revealed to everyone. In teams mode the turn passes to the other side; in coop the pair plays again.
- **Attempts exhausted or pass**: teams mode moves to `STEAL`. Coop mode fails the clue with no steal.

The author of the clue can hover the hidden word to reveal it. The word never appears in that author’s timeline.

## Steal (`STEAL`)

Teams mode only. The opposite side, spymaster included (they do not know the word), gets **one** attempt with the same hint pattern. They may also pass.

- **Stolen**: the cards are validated for the stealing side, points go to that side, and the word is revealed.
- **Failed or passed**: the word is **never revealed** (not in the timeline, not in the end summary) and the cards stay available.

Either way, the turn then passes to the stealing side.

## Score

A found or stolen clue scores:

`cardCount × 2 + min(letterCount, 12)`

Longer secret words and more selected cards both score more. One clue cannot reach the winning score alone (maximum 30).

The first side to **40** points wins. Each team (or the coop pair) has a gauge toward 40.

If fewer cards remain than `minCardsPerClue` before anyone reaches 40:

- Teams: the higher score wins; a draw is possible.
- Coop: the pair loses.

## Turn timer

If enabled, its expiry counts as a failure of the current phase: in `CLUE` the turn passes, in `GUESS` teams open `STEAL` (coop fails the clue), in `STEAL` the turn passes.

## Spy rotation

- Teams, off: each side keeps the same spymaster for the whole game.
- Teams, on: at the end of each of its turns, the next player of the side (join order, looping) becomes its spymaster. A side with one player keeps the same spymaster.
- Coop: always on. The two players alternate after every clue.
