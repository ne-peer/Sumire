import { describe, expect, it } from "vitest";
import {
  aggregateHeldSpeedCurveColumns,
  batchSpeedCurveRuns,
  classifySpeedCurveColumn,
  mergeShortSpeedCurveRuns,
} from "./speedCurveColumn";

describe("direction-colored generated speed curve columns", () => {
  it("classifies left-only columns green", () => {
    expect(classifySpeedCurveColumn([
      { speed: 40, direction: 1 },
      { speed: 55, direction: 1 },
    ])).toBe("left");
  });

  it("classifies right-only columns red", () => {
    expect(classifySpeedCurveColumn([
      { speed: 30, direction: 0 },
      { speed: 45, direction: 0 },
    ])).toBe("right");
  });

  it("classifies mixed active directions dark yellow", () => {
    expect(classifySpeedCurveColumn([
      { speed: 40, direction: 0 },
      { speed: 50, direction: 1 },
    ])).toBe("mixed");
  });

  it("classifies stopped-only columns as stopped", () => {
    expect(classifySpeedCurveColumn([
      { speed: 0, direction: 0 },
      { speed: 0, direction: 1 },
    ])).toBe("stopped");
  });

  it("gives active direction precedence for active-plus-stopped columns", () => {
    expect(classifySpeedCurveColumn([
      { speed: 0, direction: 0 },
      { speed: 35, direction: 1 },
      { speed: 0, direction: 1 },
    ])).toBe("left");
  });

  it("batches contiguous color classes", () => {
    expect(batchSpeedCurveRuns([
      "left",
      "left",
      "right",
      "mixed",
      "mixed",
      "stopped",
    ])).toEqual([
      { className: "left", startColumn: 0, endColumn: 1 },
      { className: "right", startColumn: 2, endColumn: 2 },
      { className: "mixed", startColumn: 3, endColumn: 4 },
      { className: "stopped", startColumn: 5, endColumn: 5 },
    ]);
  });

  it("holds sparse samples at high zoom and keeps every column covered", () => {
    const coverage = aggregateHeldSpeedCurveColumns([
      { timeSec: 1, renderedSpeed: 50, direction: 1 },
      { timeSec: 9, renderedSpeed: 40, direction: 0 },
    ], 20, 0, 10);
    expect(coverage).toHaveLength(20);
    expect(coverage.every((column) => column.hasData)).toBe(true);
    expect(coverage[0].leftActive).toBe(true);
    expect(coverage[19].rightActive).toBe(true);
  });

  it("smooths alternating 1-2 px direction runs and does not dash", () => {
    const merged = mergeShortSpeedCurveRuns([
      "left",
      "right",
      "left",
      "right",
      "left",
    ]);
    expect(new Set(merged).size).toBeLessThanOrEqual(2);
  });

  it("keeps a one-column run visible with overlapping adjacent runs", () => {
    const runs = batchSpeedCurveRuns([
      "left",
      "right",
      "left",
    ]);
    expect(runs).toEqual([
      { className: "left", startColumn: 0, endColumn: 0 },
      { className: "right", startColumn: 1, endColumn: 1 },
      { className: "left", startColumn: 2, endColumn: 2 },
    ]);
  });

  it("has continuous coverage across mixed/separated transition zoom", () => {
    const coverage = aggregateHeldSpeedCurveColumns([
      { timeSec: 2, renderedSpeed: 40, direction: 0 },
      { timeSec: 4, renderedSpeed: 40, direction: 1 },
      { timeSec: 6, renderedSpeed: 50, direction: 0 },
    ], 12, 1, 7);
    expect(coverage.every((column) => column.hasData)).toBe(true);
  });
});
