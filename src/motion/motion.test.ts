import { describe, expect, it } from "vitest";
import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import { serializeCsv } from "../csv/serializeCsv";
import { validateCsvText } from "../csv/validateCsv";
import { DEFAULT_SETTINGS, GeneratorSettings } from "../project/types";
import { generateMotion } from "./renderMotion";

function makeSyntheticFrames(
  count: number,
  override?: (index: number) => Partial<AudioFrame>,
): AudioFrame[] {
  return Array.from({ length: count }, (_, i) => {
    const base: AudioFrame = {
      index: i,
      timeSec: Math.round(i * 100) / 1000,
      leftRms: 0.15,
      rightRms: 0.15,
      mainRms: 0.15,
      leftPeak: 0.25,
      rightPeak: 0.25,
      peak: 0.25,
      db: -16,
      voiceActive: true,
      relativeLoudness: 0.6,
      speechContinuity: 0.9,
      excitement: 0.5,
    };
    return override ? { ...base, ...override(i) } : base;
  });
}

function makeBlock(
  id: string,
  type: Block["type"],
  startSec: number,
  endSec: number,
): Block {
  return {
    id,
    type,
    startSec,
    endSec,
    source: "manual",
    confidence: null,
    note: "",
  };
}

describe("Stage 4 motion generation", () => {
  it("produces no motion on stop-only tracks", () => {
    const frames = makeSyntheticFrames(200); // 20s
    const blocks = [makeBlock("b1", "stop", 0, 20)];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 20,
    });

    expect(result.validation.valid).toBe(true);
    expect(result.events.every((e) => e.speed === 0)).toBe(true);
    expect(result.stats.activeRatio).toBe(0);
    expect(result.frameTrace.every((f) => f.renderedSpeed === 0)).toBe(true);
  });

  it("enforces zero speed throughout stop blocks in mixed tracks", () => {
    const frames = makeSyntheticFrames(300); // 30s
    const blocks = [
      makeBlock("b1", "normal", 0, 10),
      makeBlock("b2", "stop", 10, 20),
      makeBlock("b3", "finish", 20, 30),
    ];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 30,
    });

    expect(result.validation.valid).toBe(true);
    const stopFrames = result.frameTrace.slice(100, 200);
    expect(stopFrames.every((f) => f.renderedSpeed === 0)).toBe(true);
    expect(result.frameTrace[50].renderedSpeed).toBeGreaterThan(0);
    expect(result.frameTrace[250].renderedSpeed).toBeGreaterThan(
      result.frameTrace[50].renderedSpeed,
    );
  });

  it("keeps normal speech moving smoothly in 30-80 with ~0.4s ramp intervals", () => {
    const frames = makeSyntheticFrames(200, (i) => ({
      excitement: 0.3 + 0.4 * (i / 200),
    }));
    const blocks = [makeBlock("b1", "normal", 0, 20)];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 20,
    });

    expect(result.validation.valid).toBe(true);
    expect(result.stats.activeRatio).toBeGreaterThan(0.9);

    const activeSpeeds = result.frameTrace
      .map((f) => f.renderedSpeed)
      .filter((s) => s > 0);
    expect(Math.min(...activeSpeeds)).toBeGreaterThanOrEqual(30);
    expect(Math.max(...activeSpeeds)).toBeLessThanOrEqual(80);

    // Check no rapid frame-by-frame jitter: consecutive speed changes are >= 4 frames (0.4s) apart
    let lastSpeedChangeIdx = -10;
    for (let i = 1; i < result.frameTrace.length; i += 1) {
      const prev = result.frameTrace[i - 1].renderedSpeed;
      const curr = result.frameTrace[i].renderedSpeed;
      if (prev > 0 && curr > 0 && prev !== curr) {
        expect(i - lastSpeedChangeIdx).toBeGreaterThanOrEqual(4);
        lastSpeedChangeIdx = i;
      }
    }
  });

  it("reserves 20-29 for weak teasing and 81-90 only for clear finish peaks", () => {
    const frames = makeSyntheticFrames(200, (i) => ({
      excitement: i < 100 ? 0.05 : 0.95,
      relativeLoudness: i < 100 ? 0.1 : 0.95,
    }));
    const blocks = [
      makeBlock("b1", "tease", 0, 10),
      makeBlock("b2", "finish", 10, 20),
    ];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 20,
    });

    expect(result.validation.valid).toBe(true);
    const teaseSpeeds = result.frameTrace
      .slice(0, 100)
      .map((f) => f.renderedSpeed)
      .filter((s) => s > 0);
    expect(Math.min(...teaseSpeeds)).toBeGreaterThanOrEqual(20);
    expect(Math.min(...teaseSpeeds)).toBeLessThanOrEqual(29);

    const finishSpeeds = result.frameTrace
      .slice(100, 200)
      .map((f) => f.renderedSpeed)
      .filter((s) => s > 0);
    expect(Math.max(...finishSpeeds)).toBeGreaterThanOrEqual(81);
    expect(Math.max(...finishSpeeds)).toBeLessThanOrEqual(90);
  });

  it("handles finish blocks without frequent direction reversals", () => {
    const frames = makeSyntheticFrames(300, () => ({
      excitement: 0.75,
    }));
    const blocks = [makeBlock("b1", "finish", 0, 30)];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 30,
    });

    expect(result.validation.valid).toBe(true);
    expect(result.stats.minDirectionHoldSec).toBeGreaterThanOrEqual(1.0);
    expect(result.stats.medianDirectionHoldSec).toBeGreaterThanOrEqual(2.0);
  });

  it("bridges short speech gaps at reduced speed and stops after configured silence duration", () => {
    // 0..3s speech, 3.0..3.6s short gap (0.6s < 1.0s), 3.6..7.0s speech, 7.0..10.5s long silence (3.5s)
    const frames = makeSyntheticFrames(120, (i) => {
      const inShortGap = i >= 30 && i < 36;
      const inLongSilence = i >= 70 && i < 105;
      return {
        voiceActive: !inShortGap && !inLongSilence,
        relativeLoudness: inShortGap || inLongSilence ? 0.05 : 0.7,
        excitement: 0.6,
      };
    });
    const blocks = [makeBlock("b1", "normal", 0, 12)];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 12,
    });

    expect(result.validation.valid).toBe(true);
    // Short gap (frames 30..35) stays moving (bridged) at reduced speed
    const shortGapSpeeds = result.frameTrace
      .slice(30, 36)
      .map((f) => f.renderedSpeed);
    expect(shortGapSpeeds.every((s) => s > 0)).toBe(true);
    expect(shortGapSpeeds[0]).toBeLessThan(result.frameTrace[25].renderedSpeed);

    // Long silence stops after 1.0s (frames 81..104 are stopped)
    const lateSilenceSpeeds = result.frameTrace
      .slice(82, 105)
      .map((f) => f.renderedSpeed);
    expect(lateSilenceSpeeds.every((s) => s === 0)).toBe(true);
  });

  it("triggers rests sooner at higher speed under the stimulation-load model", () => {
    const frames = makeSyntheticFrames(600, () => ({
      excitement: 0.7,
      voiceActive: true,
    })); // 60 seconds continuous speech

    const lowSpeedResult = generateMotion({
      frames,
      blocks: [makeBlock("b1", "tease", 0, 60)],
      settings: DEFAULT_SETTINGS,
      durationSec: 60,
    });

    const highSpeedResult = generateMotion({
      frames,
      blocks: [makeBlock("b1", "finish", 0, 60)],
      settings: DEFAULT_SETTINGS,
      durationSec: 60,
    });

    expect(lowSpeedResult.validation.valid).toBe(true);
    expect(highSpeedResult.validation.valid).toBe(true);

    expect(highSpeedResult.stats.restCount).toBeGreaterThan(
      lowSpeedResult.stats.restCount,
    );
    expect(highSpeedResult.stats.longestContinuousActiveRunSec).toBeLessThan(
      lowSpeedResult.stats.longestContinuousActiveRunSec,
    );

    const firstHighRestIdx = highSpeedResult.frameTrace.findIndex(
      (f) => f.restReason === "stimulation-load",
    );
    expect(firstHighRestIdx).toBeGreaterThan(0);
    expect(firstHighRestIdx).toBeLessThan(250); // rests well before 25s at finish speed
  });

  it("prefers forced rests at phrase boundaries when approaching load threshold", () => {
    // 25s track with a brief phrase dip around t=14.0s (frame 140)
    const frames = makeSyntheticFrames(250, (i) => ({
      excitement: 0.75,
      voiceActive: !(i >= 140 && i < 143),
      relativeLoudness: i >= 140 && i < 143 ? 0.1 : 0.8,
    }));
    const blocks = [makeBlock("b1", "finish", 0, 25)];

    const result = generateMotion({
      frames,
      blocks,
      settings: {
        ...DEFAULT_SETTINGS,
        stimulationLoadThreshold: 80,
      },
      durationSec: 25,
    });

    expect(result.validation.valid).toBe(true);
    const firstLoadRest = result.frameTrace.findIndex(
      (f) => f.restReason === "stimulation-load",
    );
    expect(firstLoadRest).toBe(140);
  });

  it("enforces hard 1.0s minimum direction hold and 20-90 speed clamps even with unsafe settings", () => {
    const frames = makeSyntheticFrames(150, (i) => ({
      excitement: i % 10 < 5 ? 0.1 : 0.95,
      voiceActive: i % 4 !== 0,
    }));
    const unsafeSettings: GeneratorSettings = {
      ...DEFAULT_SETTINGS,
      minDirectionHoldSec: 0.2, // below hard floor 1.0s
      targetDirectionHoldSec: 0.5,
      absoluteSpeedMin: 5, // below hard floor 20
      absoluteSpeedMax: 120, // above hard ceiling 90
      normalSpeedMin: 10,
      normalSpeedMax: 110,
    };

    const result = generateMotion({
      frames,
      blocks: [makeBlock("b1", "finish", 0, 15)],
      settings: unsafeSettings,
      durationSec: 15,
    });

    expect(result.validation.valid).toBe(true);
    expect(result.stats.minDirectionHoldSec).toBeGreaterThanOrEqual(1.0);
    for (const f of result.frameTrace) {
      expect(f.renderedSpeed === 0 || (f.renderedSpeed >= 20 && f.renderedSpeed <= 90)).toBe(true);
    }
  });

  it("reproduces the same seed and varies another seed with valid invariants", () => {
    const frames = makeSyntheticFrames(600, () => ({
      excitement: 0.75,
      voiceActive: true,
    }));
    const blocks = [makeBlock("b1", "finish", 0, 60)];

    const runA = generateMotion({
      frames,
      blocks,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 12345 },
      durationSec: 60,
    });
    const runA2 = generateMotion({
      frames,
      blocks,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 12345 },
      durationSec: 60,
    });
    const runB = generateMotion({
      frames,
      blocks,
      settings: { ...DEFAULT_SETTINGS, motionSeed: 98765 },
      durationSec: 60,
    });

    expect(runA.events).toEqual(runA2.events);
    expect(runA.events).not.toEqual(runB.events);
    expect(runA.validation.valid).toBe(true);
    expect(runB.validation.valid).toBe(true);
    for (const frame of [...runA.frameTrace, ...runB.frameTrace]) {
      expect(
        frame.renderedSpeed === 0 ||
          (frame.renderedSpeed >= 20 && frame.renderedSpeed <= 90),
      ).toBe(true);
    }

    const restDurations: number[] = [];
    for (const run of [runA, runB]) {
      let restStart = -1;
      for (let i = 0; i <= run.frameTrace.length; i += 1) {
        const stopped =
          i < run.frameTrace.length &&
          run.frameTrace[i].restReason === "stimulation-load";
        if (stopped && restStart < 0) restStart = i;
        if (!stopped && restStart >= 0) {
          restDurations.push((i - restStart) / 10);
          restStart = -1;
        }
      }
    }
    expect(restDurations.length).toBeGreaterThan(1);
    expect(new Set(restDurations.map((duration) => duration.toFixed(1))).size).toBeGreaterThan(1);
  });

  it("produces deterministic output and valid serialized UFOSA CSV", () => {
    const frames = makeSyntheticFrames(240, (i) => ({
      excitement: 0.25 + 0.65 * Math.sin((i / 240) * Math.PI),
      voiceActive: !(i >= 110 && i < 125),
    }));
    const blocks = [
      makeBlock("b1", "stop", 0, 4),
      makeBlock("b2", "tease", 4, 10),
      makeBlock("b3", "normal", 10, 17),
      makeBlock("b4", "finish", 17, 24),
    ];

    const runA = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 24,
    });
    const runB = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 24,
    });

    expect(runA.events).toEqual(runB.events);
    expect(runA.stats).toEqual(runB.stats);
    expect(runA.validation.valid).toBe(true);

    const csvText = serializeCsv(runA.events, { endTime100ms: 240 });
    expect(validateCsvText(csvText, { durationSec: 24 }).valid).toBe(true);
  });

  it("stays within duration bounds when trailing subframe exists", () => {
    // 101 frames for durationSec = 10.02s (duration100ms = 100)
    const frames = makeSyntheticFrames(101);
    const blocks = [makeBlock("b1", "normal", 0, 10.02)];

    const result = generateMotion({
      frames,
      blocks,
      settings: DEFAULT_SETTINGS,
      durationSec: 10.02,
    });

    expect(result.validation.valid).toBe(true);
    expect(result.events[result.events.length - 1].time100ms).toBeLessThanOrEqual(
      100,
    );
  });
});
