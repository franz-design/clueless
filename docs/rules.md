# Clueless — rules

Two sides (**red** and **blue**) share one word grid. Each side has a **spymaster** and **operatives**. Unlike Codenames, cards have no hidden color: the spymaster picks several cards and a **secret word** that links them, and operatives must find that word.

## Setup

- Players split into red and blue. Each side needs at least one player and one spymaster before the game can start.
- Default grid: **25** words (5×5), all available.
- Odd round order: red starts. Even order: blue starts.
- The host sets the **game rules** in the lobby; they are frozen when the round starts:

| Setting | Values | Default |
|---------|--------|---------|
| `attemptsCount` | 1–5 | 3 |
| `difficulty` | `easy`, `medium`, `hard` | `medium` |
| `minCardsPerClue` | ≥ 2 | 2 |
| `spyRotation` | on / off | off |

## Spymaster turn (`CLUE`)

The current-side spymaster selects **N available cards** (N ≥ `minCardsPerClue`) and types a **secret word**:

- One word, letters and hyphens only.
- It must not match a grid label. Comparison ignores case and accents.

## Guessing (`GUESS`)

Operatives of the current side see the selected cards and the **hint pattern**: the number of letters, the hyphens, and letters depending on the difficulty.

| Difficulty | Letters shown |
|------------|---------------|
| Easy | First and last |
| Medium | First |
| Hard | None |

They have `attemptsCount` attempts. Any operative of the side may submit a guess.

- **Found**: the N cards become **validated** for the side and take its color. The word is revealed to everyone. The turn passes to the other side.
- **Attempts exhausted**: the phase moves to `STEAL`.

## Steal (`STEAL`)

The opposite side, spymaster included (they do not know the word), gets **one** attempt with the same hint pattern.

- **Stolen**: the cards are validated for the stealing side and the word is revealed.
- **Failed**: the word is **never revealed** (not in the timeline, not in the end summary) and the cards stay available.

Either way, the turn then passes to the stealing side.

## Turn timer

If enabled, its expiry counts as a failure of the current phase: in `CLUE` the turn passes, in `GUESS` the phase moves to `STEAL`, in `STEAL` the turn passes.

## Spy rotation

- Off: each side keeps the same spymaster for the whole game.
- On: at the end of each of its turns, the next player of the side (join order, looping) becomes its spymaster. A side with one player keeps the same spymaster.

## End of game

With V_a and V_b the cards validated by each side and R the remaining available cards:

- The game ends as soon as one side cannot be caught up: V_a > V_b + R (or the reverse). That side wins.
- It also ends when R < `minCardsPerClue`. The higher score wins; a draw is possible.
