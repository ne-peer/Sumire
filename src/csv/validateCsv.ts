import {
  Direction,
  MIN_DIRECTION_HOLD_100MS,
  MIN_DIRECTION_HOLD_SEC,
  MotionEvent,
  SPEED_LIMITS,
} from "../motion/types";
import { CRLF, UTF8_BOM } from "./serializeCsv";

export interface CsvValidationIssue {
  code: string;
  message: string;
  rowIndex?: number;
}

export interface CsvValidationResult {
  valid: boolean;
  errors: CsvValidationIssue[];
}

export interface ValidateCsvOptions {
  durationSec?: number;
  minDirectionHoldSec?: number;
}

export interface ValidateCsvTextOptions extends ValidateCsvOptions {
  requireBom?: boolean;
  requireCrlf?: boolean;
}

const STRICT_INTEGER_PATTERN = /^-?\d+$/;

function parseStrictInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!STRICT_INTEGER_PATTERN.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

/**
 * Validates a sequence of MotionEvent objects against UFOSA CSV rules.
 */
export function validateMotionEvents(
  events: readonly MotionEvent[],
  options: ValidateCsvOptions = {},
): CsvValidationResult {
  const errors: CsvValidationIssue[] = [];
  const minHoldSec = options.minDirectionHoldSec ?? MIN_DIRECTION_HOLD_SEC;
  const minHold100ms = Math.round(minHoldSec * 10) || MIN_DIRECTION_HOLD_100MS;
  const maxTime100ms =
    options.durationSec !== undefined && Number.isFinite(options.durationSec)
      ? Math.round(options.durationSec * 10)
      : null;

  if (events.length === 0) {
    errors.push({
      code: "EMPTY_CSV",
      message: "CSV must contain at least one row.",
    });
    return { valid: false, errors };
  }

  let activeDirection: Direction | null = null;
  let activeDirectionStart100ms = 0;

  for (let i = 0; i < events.length; i += 1) {
    const row = events[i];

    if (!Number.isInteger(row.time100ms) || row.time100ms < 0) {
      errors.push({
        code: "INVALID_TIME",
        message: `Row ${i + 1}: time must be a non-negative integer in 100 ms units, got ${row.time100ms}.`,
        rowIndex: i,
      });
    }

    if (row.direction !== 0 && row.direction !== 1) {
      errors.push({
        code: "INVALID_DIRECTION",
        message: `Row ${i + 1}: direction must be 0 or 1, got ${row.direction}.`,
        rowIndex: i,
      });
    }

    const validSpeed =
      Number.isInteger(row.speed) &&
      (row.speed === SPEED_LIMITS.stop ||
        (row.speed >= SPEED_LIMITS.absoluteMin &&
          row.speed <= SPEED_LIMITS.absoluteMax));
    if (!validSpeed) {
      errors.push({
        code: "INVALID_SPEED",
        message: `Row ${i + 1}: speed must be 0 or an integer from ${SPEED_LIMITS.absoluteMin} to ${SPEED_LIMITS.absoluteMax}, got ${row.speed}.`,
        rowIndex: i,
      });
    }

    if (
      maxTime100ms !== null &&
      Number.isInteger(row.time100ms) &&
      row.time100ms > maxTime100ms
    ) {
      errors.push({
        code: "TIME_EXCEEDS_DURATION",
        message: `Row ${i + 1}: timestamp ${row.time100ms} exceeds audio duration (${maxTime100ms} in 100 ms units).`,
        rowIndex: i,
      });
    }

    if (i > 0) {
      const prev = events[i - 1];
      if (row.time100ms <= prev.time100ms) {
        errors.push({
          code: "NON_MONOTONIC_TIME",
          message: `Row ${i + 1}: time ${row.time100ms} must be strictly greater than previous time ${prev.time100ms}.`,
          rowIndex: i,
        });
      }

      const bothStopped = prev.speed === 0 && row.speed === 0;
      const identicalState =
        prev.direction === row.direction && prev.speed === row.speed;
      if (bothStopped || identicalState) {
        errors.push({
          code: "DUPLICATE_STATE_ROW",
          message: `Row ${i + 1}: unnecessary duplicate state row.`,
          rowIndex: i,
        });
      }
    }

    if (row.speed > 0) {
      if (activeDirection === null) {
        activeDirection = row.direction;
        activeDirectionStart100ms = row.time100ms;
      } else if (row.direction !== activeDirection) {
        const hold100ms = row.time100ms - activeDirectionStart100ms;
        if (hold100ms < minHold100ms) {
          errors.push({
            code: "MIN_DIRECTION_HOLD",
            message: `Row ${i + 1}: direction reversal after ${(hold100ms / 10).toFixed(1)}s is below minimum hold of ${minHoldSec.toFixed(1)}s.`,
            rowIndex: i,
          });
        }
        activeDirection = row.direction;
        activeDirectionStart100ms = row.time100ms;
      }
    } else {
      activeDirection = null;
    }
  }

  const last = events[events.length - 1];
  if (last.speed !== 0) {
    errors.push({
      code: "MISSING_FINAL_STOP",
      message: `Final row must have speed 0, got ${last.speed}.`,
      rowIndex: events.length - 1,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Parses UFOSA CSV text into MotionEvent objects and reports syntax/row errors.
 */
export function parseCsvText(csvText: string): {
  events: MotionEvent[];
  errors: CsvValidationIssue[];
} {
  const errors: CsvValidationIssue[] = [];
  const events: MotionEvent[] = [];

  const withoutBom = csvText.startsWith(UTF8_BOM)
    ? csvText.slice(UTF8_BOM.length)
    : csvText;
  const trimmed = withoutBom.replace(/(?:\r\n|\n|\r)+$/, "");

  if (trimmed.length === 0) {
    errors.push({
      code: "EMPTY_CSV",
      message: "CSV text is empty.",
    });
    return { events, errors };
  }

  const lines = trimmed.split(/\r\n|\n|\r/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const parts = line.split(",");
    if (parts.length !== 3) {
      errors.push({
        code: "INVALID_ROW_FORMAT",
        message: `Row ${i + 1}: expected 3 columns (time,direction,speed), got ${parts.length}.`,
        rowIndex: i,
      });
      continue;
    }

    const time100ms = parseStrictInteger(parts[0]);
    const direction = parseStrictInteger(parts[1]);
    const speed = parseStrictInteger(parts[2]);

    if (time100ms === null || direction === null || speed === null) {
      errors.push({
        code: "NON_INTEGER_VALUE",
        message: `Row ${i + 1}: all columns must be integers ("${line}").`,
        rowIndex: i,
      });
      continue;
    }

    events.push({
      time100ms,
      direction: direction as Direction,
      speed,
    });
  }

  return { events, errors };
}

/**
 * Validates raw CSV text for encoding markers (BOM, CRLF), row syntax, and UFOSA rules.
 */
export function validateCsvText(
  csvText: string,
  options: ValidateCsvTextOptions = {},
): CsvValidationResult {
  const { requireBom = true, requireCrlf = true, ...eventOptions } = options;
  const errors: CsvValidationIssue[] = [];

  if (requireBom && !csvText.startsWith(UTF8_BOM)) {
    errors.push({
      code: "MISSING_BOM",
      message: "CSV must start with UTF-8 BOM.",
    });
  }

  if (requireCrlf) {
    const body = csvText.startsWith(UTF8_BOM)
      ? csvText.slice(UTF8_BOM.length)
      : csvText;
    const hasBareLf = /(^|[^\r])\n/.test(body);
    const hasBareCr = /\r(?!\n)/.test(body);
    if (hasBareLf || hasBareCr || (body.length > 0 && !body.endsWith(CRLF))) {
      errors.push({
        code: "INVALID_LINE_ENDINGS",
        message: "CSV must use CRLF line endings.",
      });
    }
  }

  const parsed = parseCsvText(csvText);
  errors.push(...parsed.errors);

  if (parsed.errors.length === 0) {
    const semantic = validateMotionEvents(parsed.events, eventOptions);
    errors.push(...semantic.errors);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
