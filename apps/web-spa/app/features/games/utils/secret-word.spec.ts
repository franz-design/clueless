import { describe, expect, it } from 'vitest'
import { buildHintPattern, computeCluePoints, countHiddenLetters, fillHintPattern, findSecretWordDraftError } from './secret-word'

describe('countHiddenLetters', () => {
  it('counts only the boxes left to fill', () => {
    expect(countHiddenLetters('a__-__-___l')).toBe(7)
  })
})

describe('fillHintPattern', () => {
  it('puts typed letters into hidden boxes in order, keeping shown letters and hyphens', () => {
    expect(fillHintPattern({ pattern: 'a__-__-___l', typedLetters: 'rcencie' })).toBe('arc-en-ciel')
  })

  it('leaves remaining boxes hidden when not enough letters are typed', () => {
    expect(fillHintPattern({ pattern: 'b___', typedLetters: 'oa' })).toBe('boa_')
  })
})

describe('buildHintPattern', () => {
  it('shows first and last letters in easy mode, keeping hyphens', () => {
    expect(buildHintPattern({ secretWord: 'Arc-en-ciel', difficulty: 'easy' })).toBe('a__-__-___l')
  })

  it('shows the first letter only in medium mode', () => {
    expect(buildHintPattern({ secretWord: 'baguette', difficulty: 'medium' })).toBe('b_______')
  })

  it('shows no letter in hard mode', () => {
    expect(buildHintPattern({ secretWord: 'baguette', difficulty: 'hard' })).toBe('________')
  })
})

describe('findSecretWordDraftError', () => {
  const inputWords: string[] = ['Pomme', 'Été', 'Mer']

  it('accepts enough cards and a word outside the grid', () => {
    expect(findSecretWordDraftError({ words: inputWords, selectedCount: 2, minCardsPerClue: 2, secretWord: 'fruit' })).toBeNull()
  })

  it('asks for more cards below the minimum', () => {
    expect(findSecretWordDraftError({ words: inputWords, selectedCount: 1, minCardsPerClue: 2, secretWord: 'fruit' }))
      .toBe('Sélectionnez au moins 2 cartes')
  })

  it('rejects anything but letters and inner hyphens', () => {
    expect(findSecretWordDraftError({ words: inputWords, selectedCount: 2, minCardsPerClue: 2, secretWord: 'deux mots' }))
      .toBe('Un seul mot : lettres et tirets uniquement')
  })

  it('rejects a word shorter than 5 letters', () => {
    expect(findSecretWordDraftError({ words: inputWords, selectedCount: 2, minCardsPerClue: 2, secretWord: 'ETE' }))
      .toBe('Le mot doit contenir au moins 5 lettres')
  })

  it('rejects a grid label ignoring case and accents', () => {
    expect(findSecretWordDraftError({ words: inputWords, selectedCount: 2, minCardsPerClue: 2, secretWord: 'POMME' }))
      .toBe('Le mot ne doit pas être dans la grille')
  })
})

describe('computeCluePoints', () => {
  it('gives 2 points per card plus 1 per letter, hyphens excluded', () => {
    expect(computeCluePoints({ cardCount: 3, secretWord: 'vacances' })).toBe(14)
    expect(computeCluePoints({ cardCount: 2, secretWord: 'arc-en-ciel' })).toBe(13)
  })

  it('counts at most 12 letters', () => {
    expect(computeCluePoints({ cardCount: 2, secretWord: 'anticonstitutionnellement' })).toBe(16)
  })
})
