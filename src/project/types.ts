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
