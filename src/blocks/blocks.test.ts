import { describe, expect, it } from "vitest";
import { createDefaultBlocks } from "./defaultBlocks";
import {
  changeBlockType,
  convertRangeToStop,
  deleteBlock,
  mergeAdjacentBlocks,
  resizeBlockBoundary,
  splitBlock,
  validateBlocks,
} from "./editBlocks";

describe("createDefaultBlocks", () => {
  it("creates 30% tease, 30% normal, 40% finish blocks", () => {
    const blocks = createDefaultBlocks(100);
    expect(blocks).toHaveLength(3);
    expect(blocks.map((b) => [b.type, b.startSec, b.endSec])).toEqual([
      ["tease", 0, 30],
      ["normal", 30, 60],
      ["finish", 60, 100],
    ]);
    expect(blocks.every((b) => b.source === "default")).toBe(true);
    expect(validateBlocks(blocks, 100)).toEqual([]);
  });

  it("returns empty array for zero, negative, or non-finite durations", () => {
    expect(createDefaultBlocks(0)).toEqual([]);
    expect(createDefaultBlocks(-10)).toEqual([]);
    expect(createDefaultBlocks(Number.NaN)).toEqual([]);
    expect(createDefaultBlocks(Number.POSITIVE_INFINITY)).toEqual([]);
    expect(validateBlocks([], 0)).toEqual([]);
  });

  it("preserves invariants for very short durations", () => {
    for (const duration of [0.5, 0.05, 0.01, 0.002]) {
      const blocks = createDefaultBlocks(duration);
      expect(blocks.length).toBeGreaterThan(0);
      expect(validateBlocks(blocks, duration)).toEqual([]);
    }
  });
});

describe("block editing operations", () => {
  it("splits a block and preserves invariants", () => {
    const initial = createDefaultBlocks(100);
    const updated = splitBlock(initial, "block-2", 45);

    expect(updated).toHaveLength(4);
    expect(updated[1]).toMatchObject({
      id: "block-2",
      type: "normal",
      startSec: 30,
      endSec: 45,
      source: "manual",
    });
    expect(updated[2]).toMatchObject({
      type: "normal",
      startSec: 45,
      endSec: 60,
      source: "manual",
    });
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("does not split at or too close to block edges", () => {
    const initial = createDefaultBlocks(100);
    expect(splitBlock(initial, "block-2", 30)).toEqual(initial);
    expect(splitBlock(initial, "block-2", 60)).toEqual(initial);
    expect(splitBlock(initial, "block-2", 30.05)).toEqual(initial);
    expect(splitBlock(initial, "block-2", 59.95)).toEqual(initial);
    expect(splitBlock(initial, "missing", 45)).toEqual(initial);
  });

  it("resizes boundaries and clamps to minimum block duration", () => {
    const initial = createDefaultBlocks(100);

    const moved = resizeBlockBoundary(initial, 0, 25);
    expect(moved[0].endSec).toBe(25);
    expect(moved[1].startSec).toBe(25);
    expect(validateBlocks(moved, 100)).toEqual([]);

    // Dragged past left start
    const clampedLow = resizeBlockBoundary(initial, 0, -5);
    expect(clampedLow[0].endSec).toBe(0.1);
    expect(clampedLow[1].startSec).toBe(0.1);
    expect(validateBlocks(clampedLow, 100)).toEqual([]);

    // Dragged past right end
    const clampedHigh = resizeBlockBoundary(initial, 0, 70);
    expect(clampedHigh[0].endSec).toBe(59.9);
    expect(clampedHigh[1].startSec).toBe(59.9);
    expect(validateBlocks(clampedHigh, 100)).toEqual([]);
  });

  it("changes block type and marks source as manual", () => {
    const initial = createDefaultBlocks(100);
    const updated = changeBlockType(initial, "block-2", "tease");

    expect(updated[1].type).toBe("tease");
    expect(updated[1].source).toBe("manual");
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("merges adjacent blocks and preserves invariants", () => {
    const initial = createDefaultBlocks(100);
    const updated = mergeAdjacentBlocks(initial, 1);

    expect(updated).toHaveLength(2);
    expect(updated[1]).toMatchObject({
      type: "normal",
      startSec: 30,
      endSec: 100,
      source: "manual",
    });
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("deletes blocks without leaving gaps, and refuses deleting the last block", () => {
    const initial = createDefaultBlocks(100);

    const afterDeleteFirst = deleteBlock(initial, "block-1");
    expect(afterDeleteFirst).toHaveLength(2);
    expect(afterDeleteFirst[0].startSec).toBe(0);
    expect(validateBlocks(afterDeleteFirst, 100)).toEqual([]);

    const afterDeleteMiddle = deleteBlock(initial, "block-2");
    expect(afterDeleteMiddle).toHaveLength(2);
    expect(afterDeleteMiddle[0].endSec).toBe(60);
    expect(validateBlocks(afterDeleteMiddle, 100)).toEqual([]);

    const single = deleteBlock(afterDeleteMiddle, "block-3");
    expect(single).toHaveLength(1);
    expect(validateBlocks(single, 100)).toEqual([]);

    // Cannot delete the only remaining block
    expect(deleteBlock(single, single[0].id)).toEqual(single);
  });

  it("converts a selected range inside a block to a stop block", () => {
    const initial = createDefaultBlocks(100);
    const updated = convertRangeToStop(initial, 40, 50);

    expect(updated.map((b) => [b.type, b.startSec, b.endSec])).toEqual([
      ["tease", 0, 30],
      ["normal", 30, 40],
      ["stop", 40, 50],
      ["normal", 50, 60],
      ["finish", 60, 100],
    ]);
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("converts a range spanning multiple blocks and merges adjacent stop blocks", () => {
    const initial = createDefaultBlocks(100);
    const updated = convertRangeToStop(initial, 20, 75);

    expect(updated.map((b) => [b.type, b.startSec, b.endSec])).toEqual([
      ["tease", 0, 20],
      ["stop", 20, 75],
      ["finish", 75, 100],
    ]);
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("ignores empty or zero-length ranges in convertRangeToStop", () => {
    const initial = createDefaultBlocks(100);
    expect(convertRangeToStop(initial, 40, 40)).toEqual(initial);
    expect(convertRangeToStop(initial, -10, 0)).toEqual(initial);
    expect(convertRangeToStop(initial, 100, 120)).toEqual(initial);
  });
});
