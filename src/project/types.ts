import type { Block } from "../blocks/types";

export type MainChannelMode = "auto" | "left" | "right";

/**
 * Configurable generator thresholds and output settings.
 * All numeric thresholds are editable via text/number inputs in the UI.
 */
export interface GeneratorSettings {
  mainChannel: MainChannelMode;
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
}

export const DEFAULT_SETTINGS: GeneratorSettings = {
  mainChannel: "auto",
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
};

export function validateGeneratorSettings(
  settings: GeneratorSettings,
): string[] {
  const warnings: string[] = [];

  if (
    settings.silenceThresholdDb !== null &&
    (!Number.isFinite(settings.silenceThresholdDb) ||
      settings.silenceThresholdDb < -120 ||
      settings.silenceThresholdDb > 0)
  ) {
    warnings.push("無音閾値は -120 dB から 0 dB の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settings.silenceStopDurationSec) ||
    settings.silenceStopDurationSec < 0
  ) {
    warnings.push("無音停止時間は 0 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settings.gapHangoverSec) ||
    settings.gapHangoverSec < 0
  ) {
    warnings.push("ハングオーバー時間は 0 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settings.minDirectionHoldSec) ||
    settings.minDirectionHoldSec < 1
  ) {
    warnings.push("最小方向維持時間は 1.0 秒以上が必要です。");
  }
  if (
    !Number.isFinite(settings.targetDirectionHoldSec) ||
    settings.targetDirectionHoldSec < 1
  ) {
    warnings.push("目標方向維持時間は 1.0 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settings.rampIntervalSec) ||
    settings.rampIntervalSec <= 0
  ) {
    warnings.push("速度ランプ間隔は 0 より大きい値で指定してください。");
  }
  if (
    !Number.isFinite(settings.rampAmplitude) ||
    settings.rampAmplitude < 0 ||
    settings.rampAmplitude > 20
  ) {
    warnings.push("速度ランプ幅は 0–20 の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settings.stimulationLoadThreshold) ||
    settings.stimulationLoadThreshold < 10
  ) {
    warnings.push("刺激負荷しきい値は 10以上で指定してください。");
  }
  if (
    !Number.isFinite(settings.forcedRestDurationSec) ||
    settings.forcedRestDurationSec < 0.5
  ) {
    warnings.push("強制休憩時間は 0.5 秒以上で指定してください。");
  }
  if (
    !Number.isFinite(settings.absoluteSpeedMin) ||
    settings.absoluteSpeedMin < 20 ||
    settings.absoluteSpeedMin > 90
  ) {
    warnings.push("絶対最小速度は 20–90 の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settings.absoluteSpeedMax) ||
    settings.absoluteSpeedMax < 20 ||
    settings.absoluteSpeedMax > 90
  ) {
    warnings.push("絶対最大速度は 20–90 の範囲で指定してください。");
  }
  if (
    Number.isFinite(settings.absoluteSpeedMin) &&
    Number.isFinite(settings.absoluteSpeedMax) &&
    settings.absoluteSpeedMin > settings.absoluteSpeedMax
  ) {
    warnings.push("絶対最小速度が絶対最大速度を上回っています。");
  }
  if (
    !Number.isFinite(settings.normalSpeedMin) ||
    settings.normalSpeedMin < 20 ||
    settings.normalSpeedMin > 90
  ) {
    warnings.push("通常最小速度は 20–90 の範囲で指定してください。");
  }
  if (
    !Number.isFinite(settings.normalSpeedMax) ||
    settings.normalSpeedMax < 20 ||
    settings.normalSpeedMax > 90
  ) {
    warnings.push("通常最大速度は 20–90 の範囲で指定してください。");
  }
  if (
    Number.isFinite(settings.normalSpeedMin) &&
    Number.isFinite(settings.normalSpeedMax) &&
    settings.normalSpeedMin > settings.normalSpeedMax
  ) {
    warnings.push("通常速度の最小値が最大値を上回っています。");
  }

  return warnings;
}

export const PROJECT_VERSION = 1 as const;

export interface ProjectAudioMetadata {
  fileName: string;
  durationSec: number;
}

export interface ProjectData {
  version: typeof PROJECT_VERSION;
  audio: ProjectAudioMetadata;
  blocks: Block[];
  settings: GeneratorSettings;
}
