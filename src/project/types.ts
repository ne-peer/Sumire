import type { Block } from "../blocks/types";
import type { BlockDefinition } from "../blocks/definitions";

/** Legacy persisted/project value accepted only during settings migration. */
export type MainChannelMode = "auto" | "left" | "right";
export type AnalysisSource = "combined" | "left" | "right";

/**
 * Configurable generator thresholds and output settings.
 * All numeric thresholds are editable via text/number inputs in the UI.
 */
export interface GeneratorSettings {
  analysisSource: AnalysisSource;
  /** Silence threshold in dB, or null for automatic track-relative estimation. */
  silenceThresholdDb: number | null;
  outputSuffix: string;
  appendExportTimestamp: boolean;
  motionSeed: number;
}

export const DEFAULT_SETTINGS: GeneratorSettings = {
  analysisSource: "combined",
  silenceThresholdDb: null,
  outputSuffix: "_UFO",
  appendExportTimestamp: true,
  motionSeed: 1,
};

export function validateGeneratorSettings(settings: unknown): string[] {
  const warnings: string[] = [];
  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
    return ["設定がオブジェクトではありません。"];
  }
  const value = settings as Record<string, unknown>;
  if (!["combined", "left", "right"].includes(String(value.analysisSource))) {
    warnings.push("解析ソースは combined / left / right のいずれかで指定してください。");
  }
  if (value.mainChannel !== undefined &&
      !["auto", "left", "right"].includes(String(value.mainChannel))) {
    warnings.push("旧形式の主チャンネルは auto / left / right のいずれかで指定してください。");
  }
  if (typeof value.outputSuffix !== "string") {
    warnings.push("出力サフィックスは文字列で指定してください。");
  }
  if (Object.prototype.hasOwnProperty.call(value, "appendExportTimestamp") &&
      typeof value.appendExportTimestamp !== "boolean") {
    warnings.push("ファイル名に日時を付ける設定は true / false で指定してください。");
  }
  if (value.silenceThresholdDb !== null &&
      typeof value.silenceThresholdDb !== "number") {
    warnings.push("無音閾値は数値または null で指定してください。");
  }
  if (typeof value.silenceThresholdDb === "number" &&
      (!Number.isFinite(value.silenceThresholdDb) ||
       value.silenceThresholdDb < -120 ||
       value.silenceThresholdDb > 0)) {
    warnings.push("無音閾値は -120 dB から 0 dB の範囲で指定してください。");
  }
  if (value.motionSeed !== undefined &&
      (typeof value.motionSeed !== "number" ||
       !Number.isInteger(value.motionSeed) ||
       value.motionSeed < 0 ||
       value.motionSeed > 4294967295)) {
    warnings.push("モーションシードは 0–4294967295 の整数で指定してください。");
  }
  return warnings;
}

export const PROJECT_VERSION = 2 as const;

export interface ProjectAudioMetadata {
  fileName: string;
  durationSec: number;
}

export interface ProjectData {
  version: typeof PROJECT_VERSION;
  audio: ProjectAudioMetadata;
  blocks: Block[];
  definitions: BlockDefinition[];
  settings: GeneratorSettings;
}

function isValidGeneratorSettings(
  settings: Record<string, unknown>,
): settings is Record<string, unknown> & GeneratorSettings {
  return validateGeneratorSettings(settings).length === 0;
}

export function normalizeGeneratorSettings(
  settings: unknown,
): GeneratorSettings | null {
  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
    return null;
  }
  const value = settings as Record<string, unknown>;
  const legacyMainChannel = value.mainChannel;
  if (
    legacyMainChannel !== undefined &&
    !["auto", "left", "right"].includes(String(legacyMainChannel))
  ) {
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(value, "appendExportTimestamp") &&
      typeof value.appendExportTimestamp !== "boolean") {
    return null;
  }
  if (legacyMainChannel !== undefined &&
      (typeof value.outputSuffix !== "string" ||
       value.silenceThresholdDb === undefined)) {
    return null;
  }
  const analysisSource =
    value.analysisSource ??
    (legacyMainChannel === "auto" ? "combined" : legacyMainChannel);
  if (!["combined", "left", "right"].includes(String(analysisSource))) {
    return null;
  }
  if (value.outputSuffix !== undefined &&
      typeof value.outputSuffix !== "string") {
    return null;
  }
  const normalized: GeneratorSettings = {
    analysisSource: analysisSource as AnalysisSource,
    silenceThresholdDb:
      typeof value.silenceThresholdDb === "number" || value.silenceThresholdDb === null
        ? value.silenceThresholdDb
        : DEFAULT_SETTINGS.silenceThresholdDb,
    outputSuffix:
      typeof value.outputSuffix === "string"
        ? value.outputSuffix
        : DEFAULT_SETTINGS.outputSuffix,
    appendExportTimestamp:
      typeof value.appendExportTimestamp === "boolean"
        ? value.appendExportTimestamp
        : DEFAULT_SETTINGS.appendExportTimestamp,
    motionSeed:
      typeof value.motionSeed === "number"
        ? value.motionSeed
        : DEFAULT_SETTINGS.motionSeed,
  };
  if (!isValidGeneratorSettings(normalized as unknown as Record<string, unknown>)) {
    return null;
  }
  return normalized;
}

export function parsePersistedGeneratorSettings(
  jsonText: string,
): GeneratorSettings | null {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return normalizeGeneratorSettings(parsed);
  } catch {
    return null;
  }
}
