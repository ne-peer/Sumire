import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  validateGeneratorSettings,
  type GeneratorSettings,
} from "./types";

describe("generator settings validation", () => {
  it("accepts the default settings", () => {
    expect(validateGeneratorSettings(DEFAULT_SETTINGS)).toEqual([]);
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
