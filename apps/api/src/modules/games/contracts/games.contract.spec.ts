import { createGameSchema, joinGameSchema, PSEUDO_MAX_LENGTH } from './games.contract'

describe('pseudo length', () => {
  const longest = 'a'.repeat(14)
  const tooLong = 'a'.repeat(15)

  it('caps pseudos at 14 characters', () => {
    expect(PSEUDO_MAX_LENGTH).toBe(14)
  })

  it('accepts a 14-character pseudo and rejects a 15-character one when creating a game', () => {
    expect(createGameSchema.safeParse({ pseudo: longest }).success).toBe(true)
    expect(createGameSchema.safeParse({ pseudo: tooLong }).success).toBe(false)
  })

  it('accepts a 14-character pseudo and rejects a 15-character one when joining a game', () => {
    expect(joinGameSchema.safeParse({ pseudo: longest }).success).toBe(true)
    expect(joinGameSchema.safeParse({ pseudo: tooLong }).success).toBe(false)
  })
})
