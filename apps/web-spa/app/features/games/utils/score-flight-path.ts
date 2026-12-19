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

/** Time a token pops and hangs over its card before leaving. */
export const SCORE_LAUNCH_MS = 300
export const SCORE_FLIGHT_DURATION_MS = 900
/** Also the delay between two cards taking the winning color. */
export const SCORE_FLIGHT_STAGGER_MS = 200

const LAUNCH_PEAK_SCALE = 1.35
const CRUISE_SCALE = 1.1
const LANDING_START = 0.8
const LANDING_SCALE = 0.55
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

export interface TokenFrame {
  /** Eased progress along the arc, 0 at the card and 1 at the gauge. */
  t: number
  scale: number
  opacity: number
  hasLanded: boolean
}

/**
 * Overshoots past 1 then settles, for the launch pop.
 */
export function easeOutBack(t: number): number {
  if (t <= 0)
    return 0
  if (t >= 1)
    return 1
  const overshoot = 1.70158
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2
}

/**
 * Where a token stands `elapsedMs` after its own start: it pops over the card,
 * flies the arc, then shrinks and fades into the gauge.
 */
export function readTokenFrame(elapsedMs: number): TokenFrame {
  if (elapsedMs < 0)
    return { t: 0, scale: 0, opacity: 0, hasLanded: false }

  if (elapsedMs < SCORE_LAUNCH_MS) {
    const launch = elapsedMs / SCORE_LAUNCH_MS
    return { t: 0, scale: easeOutBack(launch) * LAUNCH_PEAK_SCALE, opacity: 1, hasLanded: false }
  }

  const flight = Math.min(1, (elapsedMs - SCORE_LAUNCH_MS) / SCORE_FLIGHT_DURATION_MS)
  if (flight >= 1)
    return { t: 1, scale: LANDING_SCALE, opacity: 0, hasLanded: true }

  if (flight < LANDING_START) {
    const cruise = flight / LANDING_START
    const scale = LAUNCH_PEAK_SCALE + (CRUISE_SCALE - LAUNCH_PEAK_SCALE) * cruise
    return { t: easeInOutCubic(flight), scale, opacity: 1, hasLanded: false }
  }

  const landing = (flight - LANDING_START) / (1 - LANDING_START)
  return {
    t: easeInOutCubic(flight),
    scale: CRUISE_SCALE + (LANDING_SCALE - CRUISE_SCALE) * landing,
    opacity: 1 - landing,
    hasLanded: false,
  }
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
  return SCORE_LAUNCH_MS + SCORE_FLIGHT_DURATION_MS + (tokenCount - 1) * SCORE_FLIGHT_STAGGER_MS
}
