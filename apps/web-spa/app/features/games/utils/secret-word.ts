import type { Difficulty } from '../types'
import { MAX_SCORED_LETTERS, SECRET_WORD_MIN_LETTERS } from '../types'

const HIDDEN_LETTER = '_'
const HYPHEN = '-'
const SECRET_WORD_FORMAT = /^\p{L}+(?:-\p{L}+)*$/u

/**
 * Mirrors the API comparison: case- and accent-insensitive.
 */
export function normalizeWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

interface BuildHintPatternInput {
  secretWord: string
  difficulty: Difficulty
}

/**
 * Preview of what guessers will see; the API computes the authoritative pattern.
 */
export function buildHintPattern({ secretWord, difficulty }: BuildHintPatternInput): string {
  const letters = [...secretWord.trim().toLowerCase()]
  const lastIndex = letters.length - 1
  const isLetterShown = (index: number): boolean =>
    (index === 0 && difficulty !== 'hard')
    || (index === lastIndex && difficulty === 'easy')

  return letters
    .map((letter, index) => letter === HYPHEN || isLetterShown(index) ? letter : HIDDEN_LETTER)
    .join('')
}

export function countHiddenLetters(pattern: string): number {
  return [...pattern].filter(character => character === HIDDEN_LETTER).length
}

export function countSecretWordLetters(secretWord: string): number {
  return secretWord.trim().replaceAll(HYPHEN, '').length
}

interface ComputeCluePointsInput {
  cardCount: number
  secretWord: string
}

/**
 * Points a found or stolen clue earns. Mirrors the API's `computeCluePoints` (`game-core.logic.ts`).
 */
export function computeCluePoints({ cardCount, secretWord }: ComputeCluePointsInput): number {
  return cardCount * 2 + Math.min(countSecretWordLetters(secretWord), MAX_SCORED_LETTERS)
}

interface FillHintPatternInput {
  pattern: string
  typedLetters: string
}

/**
 * Builds the guess from the pattern: shown letters and hyphens stay, hidden boxes take the typed letters in order.
 */
export function fillHintPattern({ pattern, typedLetters }: FillHintPatternInput): string {
  const letters = [...typedLetters]
  let nextLetterIndex = 0
  return [...pattern]
    .map((character) => {
      if (character !== HIDDEN_LETTER)
        return character
      const letter = letters[nextLetterIndex] ?? HIDDEN_LETTER
      nextLetterIndex += 1
      return letter
    })
    .join('')
}

interface FindSecretWordDraftErrorInput {
  words: string[]
  selectedCount: number
  minCardsPerClue: number
  secretWord: string
}

export function findSecretWordDraftError({
  words,
  selectedCount,
  minCardsPerClue,
  secretWord,
}: FindSecretWordDraftErrorInput): string | null {
  if (selectedCount < minCardsPerClue)
    return `Sélectionnez au moins ${minCardsPerClue} cartes`
  if (!SECRET_WORD_FORMAT.test(secretWord.trim()))
    return 'Un seul mot : lettres et tirets uniquement'
  if (countSecretWordLetters(secretWord) < SECRET_WORD_MIN_LETTERS)
    return `Le mot doit contenir au moins ${SECRET_WORD_MIN_LETTERS} lettres`
  const normalizedSecretWord = normalizeWord(secretWord)
  if (words.some(word => normalizeWord(word) === normalizedSecretWord))
    return 'Le mot ne doit pas être dans la grille'
  return null
}
