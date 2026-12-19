export interface FlightPoint {
  x: number
  y: number
}

interface ReadQuadraticPointInput {
  start: FlightPoint
  control: FlightPoint
  end: FlightPoint
  t: number
}

/** Points awarded for each validated card, matching `cardCount × 2` in the clue score. */
export const SCORE_CARD_POINTS = 2

export const SCORE_FLIGHT_DURATION_MS = 1200
export const SCORE_FLIGHT_STAGGER_MS = 90

const FADE_IN_END = 0.18
const FADE_OUT_START = 0.82
const MAX_ARC_LIFT_PX = 48
const ARC_LIFT_RATIO = 0.16

/**
 * Slow start and slow arrival, with a steady middle.
 */
export function easeInOutCubic(t: number): number {
  if (t <= 0)
    return 0
  if (t >= 1)
    return 1
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2
}

/**
 * Opacity along the flight: fade in, hold, then fade out.
 */
export function readFlightOpacity(t: number): number {
  if (t <= 0 || t >= 1)
    return 0
  if (t < FADE_IN_END)
    return t / FADE_IN_END
  if (t > FADE_OUT_START)
    return (1 - t) / (1 - FADE_OUT_START)
  return 1
}

export function readQuadraticPoint({ start, control, end, t }: ReadQuadraticPointInput): FlightPoint {
  const inverse = 1 - t
  return {
    x: inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * end.x,
    y: inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * end.y,
  }
}

/**
 * Gentle upward arc between a card and its gauge.
 */
export function readFlightControlPoint(start: FlightPoint, end: FlightPoint): FlightPoint {
  const distance = Math.hypot(end.x - start.x, end.y - start.y)
  const lift = Math.min(MAX_ARC_LIFT_PX, distance * ARC_LIFT_RATIO)
  return {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2 - lift,
  }
}

export function readScoreFlightTotalMs(tokenCount: number): number {
  if (tokenCount <= 0)
    return 0
  return SCORE_FLIGHT_DURATION_MS + (tokenCount - 1) * SCORE_FLIGHT_STAGGER_MS
}
