import { describe, expect, it } from 'vitest'
import {
  easeInOutCubic,
  readQuadraticPoint,
  readScoreFlightTotalMs,
  readTokenFrame,
  SCORE_CARD_POINTS,
  SCORE_FLIGHT_DURATION_MS,
  SCORE_FLIGHT_STAGGER_MS,
  SCORE_LAUNCH_MS,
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

describe('readTokenFrame', () => {
  it('is hidden before its own start', () => {
    expect(readTokenFrame(-1)).toMatchObject({ opacity: 0, scale: 0, hasLanded: false })
  })

  it('pops over the card before leaving it', () => {
    const midLaunch = readTokenFrame(SCORE_LAUNCH_MS * 0.6)
    expect(midLaunch.t).toBe(0)
    expect(midLaunch.opacity).toBe(1)
    expect(midLaunch.scale).toBeGreaterThan(1)
  })

  it('flies the arc fully visible, then shrinks and fades into the gauge', () => {
    const cruise = readTokenFrame(SCORE_LAUNCH_MS + SCORE_FLIGHT_DURATION_MS * 0.5)
    expect(cruise.t).toBeCloseTo(0.5)
    expect(cruise.opacity).toBe(1)

    const landing = readTokenFrame(SCORE_LAUNCH_MS + SCORE_FLIGHT_DURATION_MS * 0.9)
    expect(landing.opacity).toBeGreaterThan(0)
    expect(landing.opacity).toBeLessThan(1)
    expect(landing.scale).toBeLessThan(cruise.scale)
  })

  it('lands once the flight is over', () => {
    expect(readTokenFrame(SCORE_LAUNCH_MS + SCORE_FLIGHT_DURATION_MS)).toMatchObject({ t: 1, opacity: 0, hasLanded: true })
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
    expect(readScoreFlightTotalMs(1)).toBe(SCORE_LAUNCH_MS + SCORE_FLIGHT_DURATION_MS)
    expect(readScoreFlightTotalMs(3)).toBe(SCORE_LAUNCH_MS + SCORE_FLIGHT_DURATION_MS + 2 * SCORE_FLIGHT_STAGGER_MS)
  })
})
