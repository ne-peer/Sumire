import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  parsePersistedGeneratorSettings,
  validateGeneratorSettings,
  type GeneratorSettings,
} from "./types";
import { parseProjectJson, serializeProject } from "./serializeProject";
import { createDefaultBlocks } from "../blocks/defaultBlocks";

describe("generator settings validation", () => {
  it("accepts the default settings", () => {
    expect(validateGeneratorSettings(DEFAULT_SETTINGS)).toEqual([]);
  });

  describe("project serialization", () => {
    it("round-trips project JSON", () => {
      const project = {
        version: 1 as const,
        audio: { fileName: "example.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: DEFAULT_SETTINGS,
      };

      const parsed = parseProjectJson(serializeProject(project));
      expect(parsed.errors).toEqual([]);
      expect(parsed.project).toEqual(project);
    });

    it("rejects unsupported versions and invalid block partitions", () => {
      expect(parseProjectJson(JSON.stringify({
        version: 99,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: DEFAULT_SETTINGS,
      })).project).toBeNull();

      const parsed = parseProjectJson(JSON.stringify({
        version: 1,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: [],
        settings: DEFAULT_SETTINGS,
      }));
      expect(parsed.project).toBeNull();
      expect(parsed.errors.length).toBeGreaterThan(0);
    });

    it("rejects malformed JSON", () => {
      const parsed = parseProjectJson("{not json");
      expect(parsed.project).toBeNull();
      expect(parsed.errors.length).toBeGreaterThan(0);
    });

    it("defaults a missing motionSeed in legacy project settings", () => {
      const legacySettings = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>;
      delete legacySettings.motionSeed;
      const parsed = parseProjectJson(JSON.stringify({
        version: 1,
        audio: { fileName: "legacy.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: legacySettings,
      }));
      expect(parsed.errors).toEqual([]);
      expect(parsed.project?.settings.motionSeed).toBe(1);
    });

    it("rejects invalid mainChannel and outputSuffix in project settings", () => {
      const invalidMain = parseProjectJson(JSON.stringify({
        version: 1,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: { ...DEFAULT_SETTINGS, mainChannel: "sideways" },
      }));
      expect(invalidMain.project).toBeNull();
      expect(invalidMain.errors.join("\n")).toContain("主チャンネル");

      const invalidSuffix = parseProjectJson(JSON.stringify({
        version: 1,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: { ...DEFAULT_SETTINGS, outputSuffix: 123 },
      }));
      expect(invalidSuffix.project).toBeNull();
      expect(invalidSuffix.errors.join("\n")).toContain("出力サフィックス");
    });
  });

  it("reports unsafe direction, speed, and timing values", () => {
    const unsafe: GeneratorSettings = {
      ...DEFAULT_SETTINGS,
      minDirectionHoldSec: 0.5,
      absoluteSpeedMin: 95,
      absoluteSpeedMax: 10,
      normalSpeedMin: 80,
      normalSpeedMax: 30,
      rampIntervalSec: 0,
      forcedRestDurationSec: 0.1,
    };

    const warnings = validateGeneratorSettings(unsafe);
    expect(warnings.length).toBeGreaterThanOrEqual(7);
  });

  it("allows an automatic silence threshold and reports an out-of-range override", () => {
    expect(
      validateGeneratorSettings({
        ...DEFAULT_SETTINGS,
        silenceThresholdDb: null,
      }),
    ).toEqual([]);

    expect(
      validateGeneratorSettings({
        ...DEFAULT_SETTINGS,
        silenceThresholdDb: 5,
      }),
    ).not.toEqual([]);
  });
});

describe("persisted settings validation", () => {
  it("accepts complete valid settings", () => {
    expect(
      parsePersistedGeneratorSettings(JSON.stringify(DEFAULT_SETTINGS)),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it("rejects invalid mainChannel and outputSuffix", () => {
    expect(
      parsePersistedGeneratorSettings(JSON.stringify({
        ...DEFAULT_SETTINGS,
        mainChannel: "sideways",
      })),
    ).toBeNull();

    expect(
      parsePersistedGeneratorSettings(JSON.stringify({
        ...DEFAULT_SETTINGS,
        outputSuffix: 123,
      })),
    ).toBeNull();
  });

  it("rejects malformed or partial persisted settings", () => {
    expect(parsePersistedGeneratorSettings("{bad")).toBeNull();
    expect(parsePersistedGeneratorSettings(JSON.stringify({ mainChannel: "auto" }))).toBeNull();
  });

  it("defaults a missing persisted motionSeed", () => {
    const legacy = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>;
    delete legacy.motionSeed;
    const parsed = parsePersistedGeneratorSettings(JSON.stringify(legacy));
    expect(parsed).not.toBeNull();
    expect(parsed?.motionSeed).toBe(1);
  });

  it("rejects invalid motion seeds", () => {
    expect(parsePersistedGeneratorSettings(JSON.stringify({
      ...DEFAULT_SETTINGS,
      motionSeed: -1,
    }))).toBeNull();
    expect(parsePersistedGeneratorSettings(JSON.stringify({
      ...DEFAULT_SETTINGS,
      motionSeed: 4294967296,
    }))).toBeNull();
  });
});
