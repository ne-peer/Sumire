/**
 * Rotation direction in UFOSA CSV format: 0 or 1.
 */
export type Direction = 0 | 1;

/**
 * A single motion state change event.
 * `time100ms` is an integer in 100 ms units (e.g. 4140 = 414.0 seconds).
 * `speed` is 0 (stop) or an integer from 20 to 90.
 */
export interface MotionEvent {
  time100ms: number;
  direction: Direction;
  speed: number;
}

export const SPEED_LIMITS = {
  stop: 0,
  absoluteMin: 20,
  absoluteMax: 90,
  normalMin: 30,
  normalMax: 80,
} as const;

export const MIN_DIRECTION_HOLD_SEC = 1.0;
export const MIN_DIRECTION_HOLD_100MS = 10;
