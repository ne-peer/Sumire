import { MotionEvent } from "../motion/types";

export const UTF8_BOM = "\uFEFF";
export const CRLF = "\r\n";

export interface SerializeCsvOptions {
  /**
   * Optional end time in 100 ms units used when appending a final stop row
   * (if the last event is active or the event list is empty).
   */
  endTime100ms?: number;
  /**
   * When true (default), removes redundant consecutive state rows and ensures
   * the final row has speed 0.
   */
  normalize?: boolean;
}

/**
 * Normalizes motion events by removing redundant duplicate state rows and
 * ensuring a final stop row (speed = 0).
 */
export function normalizeMotionEvents(
  events: readonly MotionEvent[],
  endTime100ms?: number,
): MotionEvent[] {
  const normalized: MotionEvent[] = [];

  for (const event of events) {
    const prev = normalized[normalized.length - 1];
    if (prev) {
      const bothStopped = prev.speed === 0 && event.speed === 0;
      const identicalState =
        prev.direction === event.direction && prev.speed === event.speed;
      if (bothStopped || identicalState) {
        continue;
      }
    }
    normalized.push({ ...event });
  }

  if (normalized.length === 0) {
    const stopTime =
      endTime100ms !== undefined && Number.isFinite(endTime100ms)
        ? Math.max(0, Math.round(endTime100ms))
        : 0;
    return [{ time100ms: stopTime, direction: 0, speed: 0 }];
  }

  const last = normalized[normalized.length - 1];
  if (last.speed !== 0) {
    const stopTime =
      endTime100ms !== undefined &&
      Number.isFinite(endTime100ms) &&
      Math.round(endTime100ms) > last.time100ms
        ? Math.round(endTime100ms)
        : last.time100ms + 1;
    normalized.push({
      time100ms: stopTime,
      direction: last.direction,
      speed: 0,
    });
  }

  return normalized;
}

/**
 * Serializes motion events into UFOSA-compatible CSV text:
 * - UTF-8 BOM
 * - Headerless `time,direction,speed`
 * - CRLF line endings
 * - Final stop row (speed 0)
 */
export function serializeCsv(
  events: readonly MotionEvent[],
  options: SerializeCsvOptions = {},
): string {
  const { endTime100ms, normalize = true } = options;
  const rows = normalize
    ? normalizeMotionEvents(events, endTime100ms)
    : [...events];

  const lines = rows.map(
    (row) => `${row.time100ms},${row.direction},${row.speed}`,
  );

  return `${UTF8_BOM}${lines.join(CRLF)}${CRLF}`;
}
