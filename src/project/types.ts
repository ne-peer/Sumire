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
  silenceStopDurationSec: number;
  gapHangoverSec: number;
  minDirectionHoldSec: number;
  targetDirectionHoldSec: number;
  rampIntervalSec: number;
  rampAmplitude: number;
  stimulationLoadThreshold: number;
  forcedRestDurationSec: number;
  absoluteSpeedMin: number;
  absoluteSpeedMax: number;
  normalSpeedMin: number;
  normalSpeedMax: number;
  outputSuffix: string;
  motionSeed: number;
}

export const DEFAULT_SETTINGS: GeneratorSettings = {
  analysisSource: "combined",
  silenceThresholdDb: null,
  silenceStopDurationSec: 1.0,
  gapHangoverSec: 1.0,
  minDirectionHoldSec: 1.0,
  targetDirectionHoldSec: 4.0,
  rampIntervalSec: 0.4,
  rampAmplitude: 5,
  stimulationLoadThreshold: 100,
  forcedRestDurationSec: 2.0,
  absoluteSpeedMin: 20,
  absoluteSpeedMax: 90,
  normalSpeedMin: 30,
  normalSpeedMax: 80,
  outputSuffix: "_UFO",
  motionSeed: 1,
};

export function validateGeneratorSettings(
  settings: unknown,
): string[] {
  const warnings: string[] = [];

  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
    return ["設定がオブジェクトではありません。"];
  }

  const value = settings as Record<string, unknown>;

  if (!["combined", "left", "right"].includes(String(value.analysisSource))) {
    warnings.push("解析ソースは combined / left / right のいずれかで指定してください。");
  }
  if (
    value.mainChannel !== undefined &&
    !["auto", "left", "right"].includes(String(value.mainChannel))
  ) {
    warnings.push("旧形式の主チャンネルは auto / left / right のいずれかで指定してください。");
  }
  if (typeof value.outputSuffix !== "string") {
    warnings.push("出力サフィックスは文字列で指定してください。");
  }

  const numberKeys = [
    "silenceStopDurationSec",
    "gapHangoverSec",
    "minDirectionHoldSec",
    "targetDirectionHoldSec",
    "rampIntervalSec",
    "rampAmplitude",
    "stimulationLoadThreshold",
    "forcedRestDurationSec",
    "absoluteSpeedMin",
    "absoluteSpeedMax",
    "normalSpeedMin",
    "normalSpeedMax",
  ] as const;
  for (const key of numberKeys) {
    if (typeof value[key] !== "number") {
      warnings.push(`${key} は数値で指定してください。`);
    }
  }

  if (
    value.silenceThresholdDb !== null &&
    typeof value.silenceThresholdDb !== "number"
  ) {
    warnings.push("無音閾値は数値または null で指定してください。");
  }

  const settingsValue = value as unknown as GeneratorSettings;

  if (value.motionSeed !== undefined) {
    if (
      typeof value.motionSeed !== "number" ||
      !Number.isInteger(value.motionSeed) ||
      value.motionSeed < 0 ||
      value.motionSeed > 4294967295
    ) {
      warnings.push("モーションシードは 0–4294967295 の整数で指定してください。");
    }
  }

  if (
    settingsValue.silenceThresholdDb !== null &&
    (!Number.isFinite(settingsValue.silenceThresholdDb) ||
      settingsValue.silenceThresholdDb < -120 ||
      settingsValue.silenceThresholdDb > 0)
  ) {
    warnings.push("無音閾値は -120 dB から 0 dB の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.silenceStopDurationSec) ||
    settingsValue.silenceStopDurationSec < 0
  ) {
    warnings.push("無音停止時間は 0 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.gapHangoverSec) ||
    settingsValue.gapHangoverSec < 0
  ) {
    warnings.push("ハングオーバー時間は 0 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.minDirectionHoldSec) ||
    settingsValue.minDirectionHoldSec < 1
  ) {
    warnings.push("最小方向維持時間は 1.0 秒以上が必要です。");
  }
  if (
    !Number.isFinite(settingsValue.targetDirectionHoldSec) ||
    settingsValue.targetDirectionHoldSec < 1
  ) {
    warnings.push("目標方向維持時間は 1.0 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.rampIntervalSec) ||
    settingsValue.rampIntervalSec <= 0
  ) {
    warnings.push("速度ランプ間隔は 0 より大きい値で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.rampAmplitude) ||
    settingsValue.rampAmplitude < 0 ||
    settingsValue.rampAmplitude > 20
  ) {
    warnings.push("速度ランプ幅は 0–20 の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.stimulationLoadThreshold) ||
    settingsValue.stimulationLoadThreshold < 10
  ) {
    warnings.push("刺激負荷しきい値は 10以上で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.forcedRestDurationSec) ||
    settingsValue.forcedRestDurationSec < 0.5
  ) {
    warnings.push("強制休憩時間は 0.5 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.absoluteSpeedMin) ||
    settingsValue.absoluteSpeedMin < 20 ||
    settingsValue.absoluteSpeedMin > 90
  ) {
    warnings.push("絶対最小速度は 20–90 の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.absoluteSpeedMax) ||
    settingsValue.absoluteSpeedMax < 20 ||
    settingsValue.absoluteSpeedMax > 90
  ) {
    warnings.push("絶対最大速度は 20–90 の範囲で指定してください。");
  }
  if (
    Number.isFinite(settingsValue.absoluteSpeedMin) &&
    Number.isFinite(settingsValue.absoluteSpeedMax) &&
    settingsValue.absoluteSpeedMin > settingsValue.absoluteSpeedMax
  ) {
    warnings.push("絶対最小速度が絶対最大速度を上回っています。");
  }
  if (
    !Number.isFinite(settingsValue.normalSpeedMin) ||
    settingsValue.normalSpeedMin < 20 ||
    settingsValue.normalSpeedMin > 90
  ) {
    warnings.push("通常最小速度は 20–90 の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settingsValue.normalSpeedMax) ||
    settingsValue.normalSpeedMax < 20 ||
    settingsValue.normalSpeedMax > 90
  ) {
    warnings.push("通常最大速度は 20–90 の範囲で指定してください。");
  }
  if (
    Number.isFinite(settingsValue.normalSpeedMin) &&
    Number.isFinite(settingsValue.normalSpeedMax) &&
    settingsValue.normalSpeedMin > settingsValue.normalSpeedMax
  ) {
    warnings.push("通常速度の最小値が最大値を上回っています。");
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
  const analysisSource =
    value.analysisSource ??
    (legacyMainChannel === "auto" ? "combined" : legacyMainChannel);
  const normalized: Record<string, unknown> = {
    ...value,
    analysisSource,
    motionSeed:
      value.motionSeed === undefined
        ? DEFAULT_SETTINGS.motionSeed
        : value.motionSeed,
  };
  delete normalized.mainChannel;
  if (!isValidGeneratorSettings(normalized)) {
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
