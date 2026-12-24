import { describe, expect, it } from "vitest";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import { MotionEvent } from "../motion/types";
import { CRLF, serializeCsv, UTF8_BOM } from "./serializeCsv";
import { calculateMotionStats } from "./stats";
import { validateCsvText, validateMotionEvents } from "./validateCsv";

describe("serializeCsv", () => {
  it("writes UTF-8 BOM, CRLF, no header, and appends final stop row", () => {
    const events: MotionEvent[] = [
      { time100ms: 300, direction: 0, speed: 35 },
      { time100ms: 340, direction: 1, speed: 40 },
    ];

    const csv = serializeCsv(events, { endTime100ms: 500 });

    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).not.toContain("time,direction,speed");
    expect(csv.includes(CRLF)).toBe(true);
    expect(/(^|[^\r])\n/.test(csv.slice(1))).toBe(false);

    const lines = csv.slice(1).trimEnd().split(CRLF);
    expect(lines).toEqual(["300,0,35", "340,1,40", "500,1,0"]);

    expect(validateCsvText(csv, { durationSec: 50 }).valid).toBe(true);
  });

  it("removes redundant duplicate state rows when normalizing", () => {
    const events: MotionEvent[] = [
      { time100ms: 10, direction: 0, speed: 30 },
      { time100ms: 20, direction: 0, speed: 30 },
      { time100ms: 50, direction: 0, speed: 0 },
      { time100ms: 60, direction: 1, speed: 0 },
    ];

    const csv = serializeCsv(events);
    const lines = csv.slice(1).trimEnd().split(CRLF);
    expect(lines).toEqual(["10,0,30", "50,0,0"]);
    expect(validateCsvText(csv).valid).toBe(true);
  });

  it("emits a valid final stop row when events are empty", () => {
    const csv = serializeCsv([], { endTime100ms: 100 });
    expect(csv).toBe(`${UTF8_BOM}100,0,0${CRLF}`);
    expect(validateCsvText(csv, { durationSec: 10 }).valid).toBe(true);
  });
});

describe("validateMotionEvents & validateCsvText", () => {
  it("rejects non-monotonic timestamps", () => {
    const events: MotionEvent[] = [
      { time100ms: 100, direction: 0, speed: 35 },
      { time100ms: 100, direction: 1, speed: 35 },
      { time100ms: 90, direction: 0, speed: 0 },
    ];
    const result = validateMotionEvents(events);
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain("NON_MONOTONIC_TIME");
  });

  it("rejects invalid direction values", () => {
    const csv = `${UTF8_BOM}10,2,40${CRLF}30,0,0${CRLF}`;
    const result = validateCsvText(csv);
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain("INVALID_DIRECTION");
  });

  it("rejects speed values outside 0 or 1..100", () => {
    const low = validateMotionEvents([
      { time100ms: 10, direction: 0, speed: -1 },
      { time100ms: 30, direction: 0, speed: 0 },
    ]);
    expect(low.valid).toBe(false);
    expect(low.errors.map((e) => e.code)).toContain("INVALID_SPEED");

    const high = validateMotionEvents([
      { time100ms: 10, direction: 0, speed: 101 },
      { time100ms: 30, direction: 0, speed: 0 },
    ]);
    expect(high.valid).toBe(false);
    expect(high.errors.map((e) => e.code)).toContain("INVALID_SPEED");
  });

  it("rejects missing final stop row and timestamps exceeding duration", () => {
    const result = validateMotionEvents(
      [{ time100ms: 120, direction: 0, speed: 40 }],
      { durationSec: 10 },
    );
    const codes = result.errors.map((e) => e.code);
    expect(result.valid).toBe(false);
    expect(codes).toContain("MISSING_FINAL_STOP");
    expect(codes).toContain("TIME_EXCEEDS_DURATION");
  });

  it("rejects direction reversal faster than 1.0 second", () => {
    const result = validateMotionEvents([
      { time100ms: 100, direction: 0, speed: 50 },
      { time100ms: 105, direction: 1, speed: 50 },
      { time100ms: 120, direction: 1, speed: 0 },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain("MIN_DIRECTION_HOLD");
  });

  it("rejects invalid CSV syntax, header rows, missing BOM, and bare LF", () => {
    const withHeader = `${UTF8_BOM}time,direction,speed${CRLF}10,0,0${CRLF}`;
    expect(validateCsvText(withHeader).valid).toBe(false);

    const missingBom = `10,0,0${CRLF}`;
    const bomRes = validateCsvText(missingBom);
    expect(bomRes.valid).toBe(false);
    expect(bomRes.errors.map((e) => e.code)).toContain("MISSING_BOM");

    const bareLf = `${UTF8_BOM}10,0,30\n30,0,0\n`;
    const lfRes = validateCsvText(bareLf);
    expect(lfRes.valid).toBe(false);
    expect(lfRes.errors.map((e) => e.code)).toContain("INVALID_LINE_ENDINGS");
  });
});

describe("calculateMotionStats", () => {
  it("computes active/rest ratios, speed metrics, direction holds, and block ratios", () => {
    const blocks = createDefaultBlocks(100);
    const events: MotionEvent[] = [
      { time100ms: 300, direction: 0, speed: 40 }, // 30s..34s (4s)
      { time100ms: 340, direction: 1, speed: 60 }, // 34s..38s (4s)
      { time100ms: 380, direction: 1, speed: 0 }, // 38s..40s (2s internal rest)
      { time100ms: 400, direction: 0, speed: 80 }, // 40s..50s (10s)
      { time100ms: 500, direction: 0, speed: 0 }, // 50s..100s (stop)
    ];

    const stats = calculateMotionStats(events, blocks, 100);

    expect(stats.audioDurationSec).toBe(100);
    expect(stats.blockStats["builtin-stop"]).toEqual({ durationSec: 30, ratio: 0.3 });
    expect(stats.blockStats["builtin-tease"]).toEqual({ durationSec: 20, ratio: 0.2 });
    expect(stats.blockStats["builtin-normal"]).toEqual({ durationSec: 20, ratio: 0.2 });
    expect(stats.blockStats["builtin-climax"]).toEqual({ durationSec: 20, ratio: 0.2 });
    expect(stats.blockStats["builtin-finish"]).toEqual({ durationSec: 10, ratio: 0.1 });
    expect(stats.activeTimeSec).toBeCloseTo(18, 5);
    expect(stats.activeRatio).toBeCloseTo(0.18, 5);
    expect(stats.restTimeSec).toBeCloseTo(82, 5);
    expect(stats.restRatio).toBeCloseTo(0.82, 5);
    expect(stats.maxSpeed).toBe(80);
    expect(stats.meanSpeed).toBeCloseTo((40 * 4 + 60 * 4 + 80 * 10) / 18, 5);
    expect(stats.medianSpeed).toBe(80);
    expect(stats.directionFlipCount).toBe(2);
    expect(stats.minDirectionHoldSec).toBe(4);
    expect(stats.medianDirectionHoldSec).toBe(4);
    expect(stats.longestContinuousActiveRunSec).toBe(10);
    expect(stats.restCount).toBe(1);
    expect(stats.csvRowCount).toBe(5);
  });

  it("handles empty events safely", () => {
    const stats = calculateMotionStats([], [], 0);
    expect(stats.audioDurationSec).toBe(0);
    expect(stats.activeRatio).toBe(0);
    expect(stats.restRatio).toBe(0);
    expect(stats.maxSpeed).toBe(0);
    expect(stats.csvRowCount).toBe(0);
  });
});
