import { describe, expect, it } from 'vitest'
import {
  easeInOutCubic,
  readFlightOpacity,
  readQuadraticPoint,
  readScoreFlightTotalMs,
  SCORE_CARD_POINTS,
  SCORE_FLIGHT_DURATION_MS,
  SCORE_FLIGHT_STAGGER_MS,
} from './score-flight-path'

describe('score card points', () => {
  it('matches the two points awarded for each validated card', () => {
    expect(SCORE_CARD_POINTS).toBe(2)
  })
})

describe('easeInOutCubic', () => {
  it('starts at rest, stays slow near the ends, and finishes at rest', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25)
    expect(easeInOutCubic(0.75)).toBeGreaterThan(0.75)
  })
})

describe('readFlightOpacity', () => {
  it('fades in at the start and fades out at the end', () => {
    expect(readFlightOpacity(0)).toBe(0)
    expect(readFlightOpacity(1)).toBe(0)
    expect(readFlightOpacity(0.5)).toBe(1)
    expect(readFlightOpacity(0.09)).toBeGreaterThan(0)
    expect(readFlightOpacity(0.09)).toBeLessThan(1)
    expect(readFlightOpacity(0.91)).toBeGreaterThan(0)
    expect(readFlightOpacity(0.91)).toBeLessThan(1)
  })
})

describe('readQuadraticPoint', () => {
  it('starts at the origin, ends at the target, and stays near a gentle arc', () => {
    const start = { x: 0, y: 0 }
    const control = { x: 50, y: -20 }
    const end = { x: 100, y: 0 }

    expect(readQuadraticPoint({ start, control, end, t: 0 })).toEqual(start)
    expect(readQuadraticPoint({ start, control, end, t: 1 })).toEqual(end)

    const midpoint = readQuadraticPoint({ start, control, end, t: 0.5 })
    expect(midpoint.x).toBe(50)
    expect(midpoint.y).toBe(-10)
  })
})

describe('readScoreFlightTotalMs', () => {
  it('covers the last staggered token', () => {
    expect(readScoreFlightTotalMs(0)).toBe(0)
    expect(readScoreFlightTotalMs(1)).toBe(SCORE_FLIGHT_DURATION_MS)
    expect(readScoreFlightTotalMs(3)).toBe(SCORE_FLIGHT_DURATION_MS + 2 * SCORE_FLIGHT_STAGGER_MS)
  })
})
