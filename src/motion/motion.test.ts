import { describe, expect, it } from "vitest";
import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import {
  cloneBuiltInDefinitions,
  FINISH_DEFINITION_ID,
  STOP_DEFINITION_ID,
  type BlockDefinition,
} from "../blocks/definitions";
import { DEFAULT_SETTINGS } from "../project/types";
import { generateMotion } from "./renderMotion";

function frames(count: number, voiceActive = true): AudioFrame[] {
  return Array.from({ length: count }, (_, index) => ({
    index,
    timeSec: index / 10,
    leftRms: 0.1,
    rightRms: 0.1,
    mainRms: 0.1,
    leftPeak: 0.2,
    rightPeak: 0.2,
    peak: 0.2,
    db: -20,
    voiceActive: typeof voiceActive === "boolean" ? voiceActive : true,
    relativeLoudness: 0.5,
    speechContinuity: 1,
    excitement: 0.5,
  }));
}

function block(id: string, definitionId: string, startSec: number, endSec: number): Block {
  const type =
    definitionId === STOP_DEFINITION_ID ? "stop"
    : definitionId === "builtin-tease" ? "tease"
    : definitionId === "builtin-normal" ? "normal"
    : definitionId === "builtin-climax" ? "climax"
    : "finish";
  return { id, type, definitionId, startSec, endSec, source: "manual", confidence: null, note: "" };
}

function definition(
  id: string,
  pattern: BlockDefinition["pattern"],
  overrides: Partial<BlockDefinition> = {},
): BlockDefinition {
  return {
    id,
    name: id,
    color: "#123456",
    builtIn: false,
    speed: 50,
    pattern,
    restDurationSec: 0,
    restCount: 0,
    silenceMoves: false,
    lowSpeed: 40,
    highSpeed: 80,
    accelerationIntervalSec: 1,
    accelerationCycleCount: 4,
    direction: "right",
    smoothAcceleration: false,
    fixedReversalIntervalSec: null,
    ...overrides,
  };
}

describe("Stage 17 pattern motion", () => {
  it("generates fixed stop, long, fine, stop-rotation, acceleration, and constant patterns", () => {
    const definitions = [
      definition("stop-test", "constant", { builtIn: true, speed: 0 }),
      definition("long", "long_rotation"),
      definition("fine", "fine_reversal"),
      definition("stop-rotation", "stop_rotation", { speed: 60 }),
      definition("accel", "acceleration"),
      definition("constant", "constant", { speed: 65, direction: "left" }),
    ];
    const blocks = [
      block("b0", "stop-test", 0, 2),
      block("b1", "long", 2, 8),
      block("b2", "fine", 8, 14),
      block("b3", "stop-rotation", 14, 20),
      block("b4", "accel", 20, 30),
      block("b5", "constant", 30, 36),
    ];
    const result = generateMotion({
      frames: frames(360),
      blocks,
      definitions,
      settings: DEFAULT_SETTINGS,
      durationSec: 36,
    });
    expect(result.validation.valid).toBe(true);
    expect(result.frameTrace.slice(0, 20).every((frame) => frame.renderedSpeed === 0)).toBe(true);
    expect(result.frameTrace[50].renderedSpeed).toBeGreaterThan(0);
    expect(result.frameTrace.slice(140, 200).some((frame) => frame.renderedSpeed > 0)).toBe(true);
    expect(result.frameTrace[200].renderedSpeed).toBeGreaterThanOrEqual(40);
    expect(result.frameTrace[350].renderedSpeed).toBe(65);
  });

  it("uses finish fixedReversalIntervalSec=3 with no rest or fine jitter", () => {
    const defs = cloneBuiltInDefinitions();
    const result = generateMotion({
      frames: frames(60),
      blocks: [block("finish", FINISH_DEFINITION_ID, 0, 6)],
      definitions: defs,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 1234 },
      durationSec: 6,
    });
    expect(result.frameTrace.every((frame) => frame.restReason !== "scheduled-rest")).toBe(true);
    expect(result.frameTrace.every((frame) => frame.renderedSpeed === 90)).toBe(true);
    const reversals = result.frameTrace
      .map((frame, index) => index > 0 && frame.direction !== result.frameTrace[index - 1].direction ? index : -1)
      .filter((index) => index >= 0);
    expect(reversals.length).toBeGreaterThanOrEqual(1);
  });

  it("pauses pattern and rest progress during silence and resumes", () => {
    const defs = [
      definition("test", "long_rotation", {
        restDurationSec: 1,
        restCount: 1,
        speed: 50,
      }),
    ];
    const sourceFrames = frames(100);
    for (let i = 20; i < 40; i += 1) sourceFrames[i].voiceActive = false;
    const result = generateMotion({
      frames: sourceFrames,
      blocks: [block("b", "test", 0, 10)],
      definitions: defs,
      settings: DEFAULT_SETTINGS,
      durationSec: 10,
    });
    expect(result.frameTrace.slice(20, 40).every((frame) => frame.renderedSpeed === 0)).toBe(true);
    expect(result.frameTrace[50].renderedSpeed).toBeGreaterThan(0);
  });

  it("continues during silence when silenceMoves is enabled", () => {
    const defs = [definition("test", "constant", { speed: 55, silenceMoves: true })];
    const sourceFrames = frames(50);
    for (let i = 10; i < 30; i += 1) sourceFrames[i].voiceActive = false;
    const result = generateMotion({
      frames: sourceFrames,
      blocks: [block("b", "test", 0, 5)],
      definitions: defs,
      settings: DEFAULT_SETTINGS,
      durationSec: 5,
    });
    expect(result.frameTrace.slice(10, 30).every((frame) => frame.renderedSpeed === 55)).toBe(true);
  });

  it("supports smooth and stepped acceleration with 1-100 limits", () => {
    for (const smoothAcceleration of [false, true]) {
      const defs = [definition("accel", "acceleration", {
        lowSpeed: 1,
        highSpeed: 100,
        accelerationIntervalSec: 1,
        accelerationCycleCount: 4,
        smoothAcceleration,
      })];
      const result = generateMotion({
        frames: frames(100),
        blocks: [block("b", "accel", 0, 10)],
        definitions: defs,
        settings: DEFAULT_SETTINGS,
        durationSec: 10,
      });
      expect(result.validation.valid).toBe(true);
      expect(result.frameTrace.every((frame) =>
        frame.renderedSpeed === 0 ||
        (frame.renderedSpeed >= 1 && frame.renderedSpeed <= 100),
      )).toBe(true);
    }
  });

  it("is reproducible for the same seed and varies another seed", () => {
    const defs = [
      definition("long", "long_rotation", { restDurationSec: 1, restCount: 2 }),
    ];
    const blocks = [block("b", "long", 0, 20)];
    const runA = generateMotion({
      frames: frames(200),
      blocks,
      definitions: defs,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 12345 },
      durationSec: 20,
    });
    const runA2 = generateMotion({
      frames: frames(200),
      blocks,
      definitions: defs,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 12345 },
      durationSec: 20,
    });
    const runB = generateMotion({
      frames: frames(200),
      blocks,
      definitions: defs,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 98765 },
      durationSec: 20,
    });
    expect(runA.events).toEqual(runA2.events);
    expect(runA.events).not.toEqual(runB.events);
  });
});
