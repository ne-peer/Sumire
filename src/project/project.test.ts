import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  parsePersistedGeneratorSettings,
  validateGeneratorSettings,
} from "./types";
import { parseProjectJson, serializeProject } from "./serializeProject";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import { analyzeAudioFrames } from "../audio/analyze";
import type { RawAudioAnalysis } from "../audio/types";
import { generateMotion } from "../motion/renderMotion";
import { lookupMotionState } from "../motion/playback";
import { prepareCsvExport } from "../csv/exportMotion";
import { cloneBuiltInDefinitions } from "../blocks/definitions";

function legacySettings(mainChannel: "auto" | "left" | "right") {
  const settings: Record<string, unknown> = {
    ...DEFAULT_SETTINGS,
    mainChannel,
  };
  delete settings.analysisSource;
  delete settings.motionSeed;
  return settings;
}

function makeAlternatingStereoAnalysis(): RawAudioAnalysis {
  return {
    fileName: "alternating-stereo.wav",
    durationSec: 8,
    sampleRate: 1000,
    channelCount: 2,
    decoder: "wav-chunked",
    frames: Array.from({ length: 80 }, (_, index) => {
      const timeSec = index / 10;
      const leftActive = timeSec >= 1 && timeSec < 3;
      const rightActive = timeSec >= 5 && timeSec < 7;
      return {
        index,
        timeSec,
        leftRms: leftActive ? 0.2 : 0.001,
        rightRms: rightActive ? 0.2 : 0.001,
        leftPeak: leftActive ? 0.3 : 0.002,
        rightPeak: rightActive ? 0.3 : 0.002,
      };
    }),
  };
}

describe("generator settings validation", () => {
  it("accepts the default settings", () => {
    expect(validateGeneratorSettings(DEFAULT_SETTINGS)).toEqual([]);
  });

  describe("project serialization", () => {
    it("round-trips project JSON", () => {
      const project = {
        version: 2 as const,
        audio: { fileName: "example.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: DEFAULT_SETTINGS,
      };

      const parsed = parseProjectJson(serializeProject(project));
      expect(parsed.errors).toEqual([]);
      expect(parsed.project).toEqual(project);
    });

    it("embeds definitions and replaces placements with missing IDs by stop", () => {
      const blocks = createDefaultBlocks(100).map((block, index) =>
        index === 2 ? { ...block, definitionId: "missing-user-definition" } : block,
      );
      const parsed = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "example.wav", durationSec: 100 },
        blocks,
        definitions: cloneBuiltInDefinitions(),
        settings: DEFAULT_SETTINGS,
      }));
      expect(parsed.errors).toEqual([]);
      expect(parsed.project?.blocks[2].definitionId).toBe("builtin-stop");
    });

    it("rejects unsupported versions and invalid block partitions", () => {
      expect(parseProjectJson(JSON.stringify({
        version: 99,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: DEFAULT_SETTINGS,
      })).project).toBeNull();

      const parsed = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: [],
        definitions: cloneBuiltInDefinitions(),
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

    it("rejects old version 1 projects and defaults a missing motionSeed in version 2 settings", () => {
      const oldProject = parseProjectJson(JSON.stringify({
        version: 1,
        audio: { fileName: "legacy.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        settings: DEFAULT_SETTINGS,
      }));
      expect(oldProject.project).toBeNull();
      expect(oldProject.errors.join("\n")).toContain("サポートされていない");

      const legacySettings = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>;
      delete legacySettings.motionSeed;
      const parsed = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "legacy.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: legacySettings,
      }));
      expect(parsed.errors).toEqual([]);
      expect(parsed.project?.settings.motionSeed).toBe(1);
    });

    it("defaults a missing export timestamp setting and rejects non-boolean values", () => {
      const legacySettings = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>;
      delete legacySettings.appendExportTimestamp;
      const legacyProject = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "legacy.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: legacySettings,
      }));
      expect(legacyProject.errors).toEqual([]);
      expect(legacyProject.project?.settings.appendExportTimestamp).toBe(true);

      const invalidProject = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "legacy.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: { ...DEFAULT_SETTINGS, appendExportTimestamp: "yes" },
      }));
      expect(invalidProject.project).toBeNull();
      expect(invalidProject.errors.join("\n")).toContain("日時");
    });

    it.each([
      ["auto", "combined"],
      ["left", "left"],
      ["right", "right"],
    ] as const)("migrates legacy %s channel projects to %s analysis", (mainChannel, expected) => {
      const parsed = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "legacy.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: legacySettings(mainChannel),
      }));
      expect(parsed.errors).toEqual([]);
      expect(parsed.project?.settings.analysisSource).toBe(expected);
      expect(parsed.project?.settings.motionSeed).toBe(1);
    });

    it("rejects invalid analysis source and output suffix in project settings", () => {
      const invalidMain = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: { ...DEFAULT_SETTINGS, analysisSource: "sideways" },
      }));
      expect(invalidMain.project).toBeNull();
      expect(invalidMain.errors.join("\n")).toContain("解析ソース");

      const invalidSuffix = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: { ...DEFAULT_SETTINGS, outputSuffix: 123 },
      }));
      expect(invalidSuffix.project).toBeNull();
      expect(invalidSuffix.errors.join("\n")).toContain("出力サフィックス");
    });

    it("rejects invalid legacy channel values instead of migrating them", () => {
      const parsed = parseProjectJson(JSON.stringify({
        version: 2,
        audio: { fileName: "x.wav", durationSec: 100 },
        blocks: createDefaultBlocks(100),
        definitions: cloneBuiltInDefinitions(),
        settings: {
          ...legacySettings("auto"),
          mainChannel: "surround",
        },
      }));
      expect(parsed.project).toBeNull();
      expect(parsed.errors.join("\n")).toContain("主チャンネル");
    });
  });

  it("removes obsolete motion settings and accepts the reduced settings model", () => {
    expect(validateGeneratorSettings(DEFAULT_SETTINGS)).toEqual([]);
    expect(validateGeneratorSettings({
      ...DEFAULT_SETTINGS,
      analysisSource: "combined",
      silenceThresholdDb: null,
      motionSeed: 42,
    })).toEqual([]);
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

  describe("analysis source end-to-end", () => {
    it("uses persisted and project sources for analysis, motion, simulation, statistics, and CSV", () => {
      const rawAudio = makeAlternatingStereoAnalysis();
      const blocks = createDefaultBlocks(rawAudio.durationSec);
      const results = new Map<string, {
        analysis: ReturnType<typeof analyzeAudioFrames>;
        motion: ReturnType<typeof generateMotion>;
        csvText: string;
      }>();

      for (const analysisSource of ["combined", "left", "right"] as const) {
        const sourceSettings = {
          ...DEFAULT_SETTINGS,
          analysisSource,
        };
        const persistedSettings = parsePersistedGeneratorSettings(
          JSON.stringify(sourceSettings),
        );
        expect(persistedSettings?.analysisSource).toBe(analysisSource);
        if (!persistedSettings) throw new Error("Valid persisted settings were rejected.");

        const parsedProject = parseProjectJson(JSON.stringify({
          version: 2,
          audio: { fileName: rawAudio.fileName, durationSec: rawAudio.durationSec },
          blocks,
          definitions: cloneBuiltInDefinitions(),
          settings: sourceSettings,
        }));
        expect(parsedProject.errors).toEqual([]);
        if (!parsedProject.project) throw new Error("Valid project settings were rejected.");
        expect(parsedProject.project.settings.analysisSource).toBe(analysisSource);

        const persistedAnalysis = analyzeAudioFrames(rawAudio, persistedSettings);
        const projectAnalysis = analyzeAudioFrames(
          rawAudio,
          parsedProject.project.settings,
        );
        expect(persistedAnalysis.analysisSource).toBe(analysisSource);
        expect(projectAnalysis.frames).toEqual(persistedAnalysis.frames);

        const motion = generateMotion({
          frames: projectAnalysis.frames,
          blocks: parsedProject.project.blocks,
          settings: parsedProject.project.settings,
          durationSec: rawAudio.durationSec,
        });
        const exportResult = prepareCsvExport({
          analysis: persistedAnalysis,
          blocks,
          settings: persistedSettings,
        });
        expect(exportResult.errors).toEqual([]);
        expect(exportResult.csvText).not.toBeNull();
        results.set(analysisSource, {
          analysis: projectAnalysis,
          motion,
          csvText: exportResult.csvText ?? "",
        });
      }

      const combined = results.get("combined")!;
      const left = results.get("left")!;
      const right = results.get("right")!;
      const leftSpeechFrame = 25;
      const rightSpeechFrame = 55;

      expect(combined.analysis.frames[leftSpeechFrame].voiceActive).toBe(true);
      expect(combined.analysis.frames[rightSpeechFrame].voiceActive).toBe(true);
      expect(left.analysis.frames[leftSpeechFrame].voiceActive).toBe(true);
      expect(left.analysis.frames[rightSpeechFrame].voiceActive).toBe(false);
      expect(right.analysis.frames[leftSpeechFrame].voiceActive).toBe(false);
      expect(right.analysis.frames[rightSpeechFrame].voiceActive).toBe(true);

      expect(combined.motion.frameTrace[leftSpeechFrame].renderedSpeed).toBeGreaterThan(0);
      expect(combined.motion.frameTrace[rightSpeechFrame].renderedSpeed).toBeGreaterThan(0);
      expect(left.motion.frameTrace[rightSpeechFrame].renderedSpeed).toBe(0);
      expect(right.motion.frameTrace[leftSpeechFrame].renderedSpeed).toBe(0);
      expect(combined.motion.stats.activeRatio).toBeGreaterThan(
        left.motion.stats.activeRatio,
      );
      expect(combined.motion.stats.activeRatio).toBeGreaterThan(
        right.motion.stats.activeRatio,
      );
      expect(
        lookupMotionState(left.motion.frameTrace, blocks, 5.5).isStopped,
      ).toBe(true);
      expect(
        lookupMotionState(right.motion.frameTrace, blocks, 1.5).isStopped,
      ).toBe(true);
      expect(new Set([
        combined.csvText,
        left.csvText,
        right.csvText,
      ]).size).toBe(3);
    });
  });

  it("rejects invalid analysis source and output suffix", () => {
    expect(
      parsePersistedGeneratorSettings(JSON.stringify({
        ...DEFAULT_SETTINGS,
        analysisSource: "sideways",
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

  it("defaults a missing persisted export timestamp setting and rejects non-boolean values", () => {
    const legacy = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>;
    delete legacy.appendExportTimestamp;
    expect(parsePersistedGeneratorSettings(JSON.stringify(legacy))?.appendExportTimestamp)
      .toBe(true);
    expect(parsePersistedGeneratorSettings(JSON.stringify({
      ...DEFAULT_SETTINGS,
      appendExportTimestamp: 1,
    }))).toBeNull();
    expect(validateGeneratorSettings({
      ...DEFAULT_SETTINGS,
      appendExportTimestamp: "true",
    })).toContain("ファイル名に日時を付ける設定は true / false で指定してください。");
    expect(validateGeneratorSettings({
      ...DEFAULT_SETTINGS,
      appendExportTimestamp: undefined,
    })).toContain("ファイル名に日時を付ける設定は true / false で指定してください。");
  });

  it.each([
    ["auto", "combined"],
    ["left", "left"],
    ["right", "right"],
  ] as const)("migrates legacy persisted %s channel to %s analysis", (mainChannel, expected) => {
    const parsed = parsePersistedGeneratorSettings(
      JSON.stringify(legacySettings(mainChannel)),
    );
    expect(parsed?.analysisSource).toBe(expected);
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

  it("rejects invalid legacy persisted channel values", () => {
    expect(parsePersistedGeneratorSettings(JSON.stringify({
      ...legacySettings("auto"),
      mainChannel: "surround",
    }))).toBeNull();
  });
});
