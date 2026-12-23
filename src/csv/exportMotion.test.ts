import { describe, expect, it } from "vitest";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import type { AudioAnalysisResult, AudioFrame } from "../audio/types";
import { DEFAULT_SETTINGS } from "../project/types";
import { prepareCsvExport } from "./exportMotion";

function makeAnalysis(durationSec: number): AudioAnalysisResult {
  const frames: AudioFrame[] = [];
  for (let i = 0; i < durationSec * 10; i += 1) {
    frames.push({
      index: i,
      timeSec: i / 10,
      leftRms: 0,
      rightRms: 0,
      mainRms: 0,
      leftPeak: 0,
      rightPeak: 0,
      peak: 0,
      db: -100,
      voiceActive: false,
      relativeLoudness: 0,
      speechContinuity: 0,
      excitement: 0,
    });
  }
  return {
    fileName: "synthetic.wav",
    durationSec,
    sampleRate: 1000,
    channelCount: 1,
    decoder: "wav-chunked",
    mainChannelMode: "auto",
    selectedMainChannel: "left",
    leftSummary: { rmsMean: 0, activeRatio: 0, energyScore: 0 },
    rightSummary: { rmsMean: 0, activeRatio: 0, energyScore: 0 },
    noiseFloorDb: -100,
    voiceActiveRatio: 0,
    meanExcitement: 0,
    maxExcitement: 0,
    frames,
  };
}

describe("prepareCsvExport", () => {
  it("regenerates and validates serializable CSV synchronously", () => {
    const analysis = makeAnalysis(5);
    const result = prepareCsvExport({
      analysis,
      blocks: createDefaultBlocks(5),
      settings: DEFAULT_SETTINGS,
    });

    expect(result.errors).toEqual([]);
    expect(result.csvText).not.toBeNull();
    expect(result.csvText?.startsWith("\uFEFF")).toBe(true);
    expect(result.csvText?.includes("\r\n")).toBe(true);
  });

  it("rejects invalid settings before serialization", () => {
    const result = prepareCsvExport({
      analysis: makeAnalysis(5),
      blocks: createDefaultBlocks(5),
      settings: {
        ...DEFAULT_SETTINGS,
        mainChannel: "sideways" as never,
        outputSuffix: 123 as never,
      },
    });

    expect(result.csvText).toBeNull();
    expect(result.errors.join("\n")).toContain("主チャンネル");
    expect(result.errors.join("\n")).toContain("出力サフィックス");
  });
});
