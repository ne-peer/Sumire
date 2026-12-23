import type { MainChannelMode } from "../project/types";

export type AudioDecoderKind = "wav-chunked" | "web-audio";

/**
 * Minimal per-100ms-frame metrics extracted during decoding/streaming.
 * Raw PCM samples are discarded immediately after computing these values.
 */
export interface RawAudioFrame {
  index: number;
  timeSec: number;
  leftRms: number;
  rightRms: number;
  leftPeak: number;
  rightPeak: number;
}

export interface RawAudioAnalysis {
  fileName: string;
  durationSec: number;
  sampleRate: number;
  channelCount: number;
  decoder: AudioDecoderKind;
  frames: RawAudioFrame[];
}

/**
 * Full 100 ms analysis frame aligned with UFOSA CSV time units.
 */
export interface AudioFrame {
  index: number;
  timeSec: number;
  leftRms: number;
  rightRms: number;
  mainRms: number;
  leftPeak: number;
  rightPeak: number;
  peak: number;
  db: number;
  voiceActive: boolean;
  relativeLoudness: number;
  speechContinuity: number;
  excitement: number;
}

export interface ChannelSummary {
  rmsMean: number;
  activeRatio: number;
  energyScore: number;
}

export interface AudioAnalysisResult {
  fileName: string;
  durationSec: number;
  sampleRate: number;
  channelCount: number;
  decoder: AudioDecoderKind;
  mainChannelMode: MainChannelMode;
  selectedMainChannel: "left" | "right";
  leftSummary: ChannelSummary;
  rightSummary: ChannelSummary;
  noiseFloorDb: number;
  voiceActiveRatio: number;
  meanExcitement: number;
  maxExcitement: number;
  frames: AudioFrame[];
}
