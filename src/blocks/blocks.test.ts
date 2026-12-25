import { describe, expect, it } from "vitest";
import { createDefaultBlocks } from "./defaultBlocks";
import {
  convertRangeToStop,
  deleteBlock,
  mergeAdjacentBlocks,
  resizeBlockBoundary,
  splitBlock,
  validateBlocks,
} from "./editBlocks";
import {
  BUILTIN_BLOCK_DEFINITIONS,
  createUserDefinition,
  deleteBlockDefinition,
  duplicateBlockDefinition,
  forceDeleteBlockDefinition,
  reorderBlockDefinitions,
  parseBlockSettingsFile,
  serializeBlockSettingsFile,
  canUseRandomPlacement,
  correctRandomPlacementRange,
  createRandomPlacements,
  deriveScheduledRestCount,
  migrateBlockDefinitionLegacy,
  restIntervalSec,
  resetBuiltInDefinition,
  reversalIntervalSec,
  updateBlockDefinition,
  validateBlockDefinitions,
} from "./definitions";

describe("createDefaultBlocks", () => {
  it("creates the Stage 16 20/20/20/20/10/10 initial layout", () => {
    const blocks = createDefaultBlocks(100);
    expect(blocks).toHaveLength(6);
    expect(blocks.map((b) => [b.definitionId, b.startSec, b.endSec])).toEqual([
      ["builtin-stop", 0, 20],
      ["builtin-tease", 20, 40],
      ["builtin-normal", 40, 60],
      ["builtin-climax", 60, 80],
      ["builtin-finish", 80, 90],
      ["builtin-stop", 90, 100],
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

describe("Stage 23 frequency and migration", () => {
  it("maps rest and reversal frequencies to approximate intervals", () => {
    expect(restIntervalSec(1)).toBeCloseTo(120, 0);
    expect(restIntervalSec(25)).toBeGreaterThan(45);
    expect(restIntervalSec(25)).toBeLessThan(55);
    expect(restIntervalSec(50)).toBeGreaterThan(15);
    expect(restIntervalSec(50)).toBeLessThan(23);
    expect(restIntervalSec(75)).toBeGreaterThan(7);
    expect(restIntervalSec(75)).toBeLessThan(8.5);
    expect(restIntervalSec(100)).toBeCloseTo(3, 0);
    expect(reversalIntervalSec(1)).toBeCloseTo(10, 1);
    expect(reversalIntervalSec(5)).toBeCloseTo(3.2, 1);
    expect(reversalIntervalSec(10)).toBeCloseTo(0.75, 2);
  });

  it("caps short-placement scheduled rests and derives frequency counts", () => {
    expect(deriveScheduledRestCount(5, 100, 2)).toBe(0);
    expect(deriveScheduledRestCount(10, 100, 2)).toBeLessThanOrEqual(1);
    expect(deriveScheduledRestCount(60, 50, 1)).toBeLessThanOrEqual(
      Math.floor(60 * 0.3),
    );
  });

  it("migrates legacy patterns, rest counts, and jitter defaults", () => {
    const migrated = migrateBlockDefinitionLegacy({
      id: "legacy",
      name: "Legacy",
      color: "#123456",
      builtIn: false,
      speed: 50,
      pattern: "fine_reversal",
      restDurationSec: 1,
      restCount: 2,
      silenceMoves: false,
      lowSpeed: 40,
      highSpeed: 80,
      accelerationIntervalSec: 1,
      accelerationCycleCount: 4,
      direction: "right",
      smoothAcceleration: false,
      fixedReversalIntervalSec: null,
    });
    expect(migrated).toMatchObject({
      pattern: "reversal",
      reversalFrequency: 9,
      restFrequency: 35,
      restJitterEnabled: true,
      reversalJitterEnabled: true,
    });
  });

  it("resets only the built-in definition and preserves order", () => {
    const definitions = [...BUILTIN_BLOCK_DEFINITIONS];
    const edited = definitions.map((definition) =>
      definition.id === "builtin-normal"
        ? { ...definition, name: "Edited", speed: 99, restFrequency: 80 }
        : definition,
    );
    const reset = resetBuiltInDefinition(edited, "builtin-normal");
    expect(reset.map((definition) => definition.id)).toEqual(
      edited.map((definition) => definition.id),
    );
    expect(reset[2]).toMatchObject({
      name: "通常",
      speed: 50,
      restFrequency: 35,
    });
  });
});

describe("Stage 18 random placement", () => {
  it("uses an equal pool, avoids consecutive definitions by default, and keeps a remainder", () => {
    const definitions = [...BUILTIN_BLOCK_DEFINITIONS];
    const ids = ["builtin-stop", "builtin-tease", "builtin-normal"];
    const blocks = createRandomPlacements({
      durationSec: 47,
      minPlacementLengthSec: 15,
      maxPlacementLengthSec: 15,
      selectedDefinitionIds: ids,
      definitions,
      randomSeed: 1234,
    });
    expect(validateBlocks(blocks, 47)).toEqual([]);
    expect(blocks).toHaveLength(4);
    expect(blocks[3].endSec - blocks[3].startSec).toBe(2);
    for (let i = 1; i < blocks.length; i += 1) {
      expect(blocks[i].definitionId).not.toBe(blocks[i - 1].definitionId);
    }
  });

  it("allows consecutive draws and redraws with a separate random seed", () => {
    const definitions = [...BUILTIN_BLOCK_DEFINITIONS];
    const ids = ["builtin-tease", "builtin-normal"];
    const first = createRandomPlacements({
      durationSec: 100,
      minPlacementLengthSec: 10,
      maxPlacementLengthSec: 10,
      selectedDefinitionIds: ids,
      definitions,
      allowDuplicates: true,
      randomSeed: 10,
    });
    const second = createRandomPlacements({
      durationSec: 100,
      minPlacementLengthSec: 10,
      maxPlacementLengthSec: 10,
      selectedDefinitionIds: ids,
      definitions,
      allowDuplicates: true,
      randomSeed: 11,
    });
    expect(first).not.toEqual(second);
  });

  it("requires at least two unique selected definitions", () => {
    expect(canUseRandomPlacement([])).toBe(false);
    expect(canUseRandomPlacement(["builtin-stop"])).toBe(false);
    expect(canUseRandomPlacement(["builtin-stop", "builtin-stop"])).toBe(false);
    expect(canUseRandomPlacement(["builtin-stop", "builtin-tease"])).toBe(true);
  });

  it("draws whole-second lengths inclusively and keeps a short remainder", () => {
    const blocks = createRandomPlacements({
      durationSec: 47,
      minPlacementLengthSec: 5,
      maxPlacementLengthSec: 20,
      selectedDefinitionIds: ["builtin-stop", "builtin-tease"],
      definitions: [...BUILTIN_BLOCK_DEFINITIONS],
      randomSeed: 1234,
      allowDuplicates: true,
    });
    expect(validateBlocks(blocks, 47)).toEqual([]);
    for (const block of blocks.slice(0, -1)) {
      const length = block.endSec - block.startSec;
      expect(Number.isInteger(length)).toBe(true);
      expect(length).toBeGreaterThanOrEqual(5);
      expect(length).toBeLessThanOrEqual(20);
    }
    expect(blocks[blocks.length - 1].endSec - blocks[blocks.length - 1].startSec).toBeLessThan(20);
  });

  it("corrects crossed ranges in both directions and preserves equal bounds", () => {
    expect(correctRandomPlacementRange(25, 20, "minimum")).toEqual({
      minLengthSec: 25,
      maxLengthSec: 25,
    });
    expect(correctRandomPlacementRange(25, 10, "maximum")).toEqual({
      minLengthSec: 10,
      maxLengthSec: 10,
    });
    expect(correctRandomPlacementRange(12, 12, "minimum")).toEqual({
      minLengthSec: 12,
      maxLengthSec: 12,
    });
  });

  it("defaults random placement lengths to 10–20 seconds", () => {
    expect(correctRandomPlacementRange(Number.NaN, Number.NaN, "minimum")).toEqual({
      minLengthSec: 10,
      maxLengthSec: 20,
    });
    const blocks = createRandomPlacements({
      durationSec: 63,
      selectedDefinitionIds: ["builtin-tease", "builtin-normal"],
      definitions: [...BUILTIN_BLOCK_DEFINITIONS],
      randomSeed: 1234,
      allowDuplicates: true,
    });
    expect(blocks.length).toBeGreaterThan(1);
    for (const block of blocks.slice(0, -1)) {
      const length = block.endSec - block.startSec;
      expect(length).toBeGreaterThanOrEqual(10);
      expect(length).toBeLessThanOrEqual(20);
    }
  });
});

describe("Stage 16 stimulation definitions", () => {
  it("round-trips and validates block-settings files", () => {
    const json = serializeBlockSettingsFile(BUILTIN_BLOCK_DEFINITIONS);
    const parsed = parseBlockSettingsFile(json);
    expect(parsed.errors).toEqual([]);
    expect(parsed.data?.definitions).toEqual(BUILTIN_BLOCK_DEFINITIONS);
    expect(parseBlockSettingsFile('{"version":1,"definitions":[]}').data).toBeNull();
  });
  it("provides valid built-in definitions and enforces the 200-definition limit", () => {
    expect(validateBlockDefinitions(BUILTIN_BLOCK_DEFINITIONS)).toEqual([]);
    let definitions = [...BUILTIN_BLOCK_DEFINITIONS];
    while (definitions.length < 200) definitions = createUserDefinition(definitions);
    expect(validateBlockDefinitions(definitions)).toEqual([]);
    expect(createUserDefinition(definitions)).toHaveLength(200);
  });

  it("supports add, duplicate, edit, reorder, and user deletion", () => {
    let definitions = [...BUILTIN_BLOCK_DEFINITIONS];
    definitions = createUserDefinition(definitions, "低速");
    const userId = definitions[definitions.length - 1].id;
    definitions = duplicateBlockDefinition(definitions, userId);
    const copyId = definitions[definitions.length - 1].id;
    definitions = updateBlockDefinition(definitions, copyId, { name: "編集済み", speed: 42, color: "#123456" });
    expect(definitions.find((definition) => definition.id === copyId)).toMatchObject({
      name: "編集済み",
      speed: 42,
      color: "#123456",
      builtIn: false,
    });
    definitions = reorderBlockDefinitions(definitions, 6, 1);
    expect(definitions[1].id).toBe(copyId);
    definitions = deleteBlockDefinition(definitions, copyId);
    expect(definitions.some((definition) => definition.id === copyId)).toBe(false);
  });

  it("protects built-ins and force-deletes in-use user placements", () => {
    const definitions = [...BUILTIN_BLOCK_DEFINITIONS];
    expect(deleteBlockDefinition(definitions, "builtin-stop")).toEqual(definitions);
    const withUser = createUserDefinition(definitions, "カスタム");
    const userId = withUser[withUser.length - 1].id;
    const placements = createDefaultBlocks(100).map((block, index) =>
      index === 2 ? { ...block, definitionId: userId } : block,
    );
    const result = forceDeleteBlockDefinition(withUser, placements, userId);
    expect(result.replacements).toBe(1);
    expect(result.placements[2]).toMatchObject({
      definitionId: "builtin-stop",
    });
  });
});

describe("block editing operations", () => {
  it("splits a block and preserves invariants", () => {
    const initial = createDefaultBlocks(100);
    const updated = splitBlock(initial, "block-2", 30);

    expect(updated).toHaveLength(7);
    expect(updated[1]).toMatchObject({
      id: "block-2",
      startSec: 20,
      endSec: 30,
      source: "manual",
    });
    expect(updated[2]).toMatchObject({
      startSec: 30,
      endSec: 40,
      source: "manual",
    });
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("does not split at or too close to block edges", () => {
    const initial = createDefaultBlocks(100);
    expect(splitBlock(initial, "block-2", 20)).toEqual(initial);
    expect(splitBlock(initial, "block-2", 40)).toEqual(initial);
    expect(splitBlock(initial, "block-2", 20.05)).toEqual(initial);
    expect(splitBlock(initial, "block-2", 39.95)).toEqual(initial);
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
    expect(clampedHigh[0].endSec).toBe(39.9);
    expect(clampedHigh[1].startSec).toBe(39.9);
    expect(validateBlocks(clampedHigh, 100)).toEqual([]);
  });

  it("merges adjacent blocks and preserves invariants", () => {
    const initial = createDefaultBlocks(100);
    const updated = mergeAdjacentBlocks(initial, 1);

    expect(updated).toHaveLength(5);
    expect(updated[1]).toMatchObject({
      startSec: 20,
      endSec: 60,
      source: "manual",
    });
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("deletes blocks without leaving gaps, and refuses deleting the last block", () => {
    const initial = createDefaultBlocks(100);

    const afterDeleteFirst = deleteBlock(initial, "block-1");
    expect(afterDeleteFirst).toHaveLength(5);
    expect(afterDeleteFirst[0].startSec).toBe(0);
    expect(validateBlocks(afterDeleteFirst, 100)).toEqual([]);

    const afterDeleteMiddle = deleteBlock(initial, "block-2");
    expect(afterDeleteMiddle).toHaveLength(5);
    expect(afterDeleteMiddle[1].endSec).toBe(60);
    expect(validateBlocks(afterDeleteMiddle, 100)).toEqual([]);

    let remaining = afterDeleteMiddle;
    while (remaining.length > 1) {
      remaining = deleteBlock(remaining, remaining[remaining.length - 1].id);
      expect(validateBlocks(remaining, 100)).toEqual([]);
    }
    expect(deleteBlock(remaining, remaining[0].id)).toEqual(remaining);
  });

  it("converts a selected range inside a block to a stop block", () => {
    const initial = createDefaultBlocks(100);
    const updated = convertRangeToStop(initial, 40, 50);

    expect(updated.some((b) => b.definitionId === "builtin-stop" &&
      b.startSec === 40 && b.endSec === 50)).toBe(true);
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("converts a range spanning multiple blocks and merges adjacent stop blocks", () => {
    const initial = createDefaultBlocks(100);
    const updated = convertRangeToStop(initial, 20, 75);

    expect(updated.some((b) => b.definitionId === "builtin-stop" &&
      b.startSec === 0 && b.endSec === 75)).toBe(true);
    expect(validateBlocks(updated, 100)).toEqual([]);
  });

  it("ignores empty or zero-length ranges in convertRangeToStop", () => {
    const initial = createDefaultBlocks(100);
    expect(convertRangeToStop(initial, 40, 40)).toEqual(initial);
    expect(convertRangeToStop(initial, -10, 0)).toEqual(initial);
    expect(convertRangeToStop(initial, 100, 120)).toEqual(initial);
  });
});
