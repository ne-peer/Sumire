import type {
  AnalysisSource,
  GeneratorSettings,
  MainChannelMode,
} from "../project/types";
import { computeExcitementScores } from "./excitement";
import type {
  AudioAnalysisResult,
  AudioFrame,
  ChannelSummary,
  RawAudioAnalysis,
  RawAudioFrame,
} from "./types";
import {
  computeSpeechContinuity,
  detectVoiceActivity,
  percentile,
  rmsToDb,
} from "./voiceActivity";

function summarizeChannel(
  frames: readonly RawAudioFrame[],
  channel: "left" | "right",
): ChannelSummary {
  if (frames.length === 0) {
    return { rmsMean: 0, activeRatio: 0, energyScore: 0 };
  }

  const rmsValues = frames.map((f) =>
    channel === "left" ? f.leftRms : f.rightRms,
  );
  const vad = detectVoiceActivity(rmsValues, { gapHangoverSec: 0.4 });
  const rmsMean = rmsValues.reduce((sum, v) => sum + v, 0) / rmsValues.length;
  const activeCount = vad.voiceActive.filter(Boolean).length;
  const activeRatio = activeCount / frames.length;

  // Weight both sustained voice activity and mean RMS energy
  const energyScore = activeRatio * 0.5 + Math.min(1, rmsMean * 4) * 0.5;
  return { rmsMean, activeRatio, energyScore };
}

/**
 * Selects one fixed main channel for the track based on voice activity and energy.
 */
export function selectMainChannel(
  frames: readonly RawAudioFrame[],
  channelCount: number,
  mode: MainChannelMode,
): {
  selected: "left" | "right";
  leftSummary: ChannelSummary;
  rightSummary: ChannelSummary;
} {
  const leftSummary = summarizeChannel(frames, "left");
  const rightSummary =
    channelCount >= 2 ? summarizeChannel(frames, "right") : { ...leftSummary };

  if (channelCount < 2) {
    return { selected: "left", leftSummary, rightSummary };
  }
  if (mode === "left" || mode === "right") {
    return { selected: mode, leftSummary, rightSummary };
  }

  // Compare combined active energy; prefer left on ties
  const leftScore =
    leftSummary.activeRatio * Math.max(0.001, leftSummary.rmsMean);
  const rightScore =
    rightSummary.activeRatio * Math.max(0.001, rightSummary.rmsMean);

  const selected =
    rightScore > leftScore * 1.05 ? "right" : "left";

  return { selected, leftSummary, rightSummary };
}

/**
 * Runs full 100 ms frame analysis on decoded/streamed raw audio frames.
 */
export function analyzeAudioFrames(
  raw: RawAudioAnalysis,
  settings: Partial<
    Pick<
      GeneratorSettings,
      "analysisSource" | "silenceThresholdDb" | "gapHangoverSec"
    >
  > & { mainChannel?: MainChannelMode } = {},
): AudioAnalysisResult {
  const legacyMainChannel = settings.mainChannel ?? "auto";
  const analysisSource: AnalysisSource =
    settings.analysisSource ??
    (legacyMainChannel === "auto" ? "combined" : legacyMainChannel);
  const { leftSummary, rightSummary } = selectMainChannel(
    raw.frames,
    raw.channelCount,
    analysisSource === "combined" ? "auto" : analysisSource,
  );

  const leftRmsValues = raw.frames.map((frame) => frame.leftRms);
  const rightRmsValues = raw.frames.map((frame) => frame.rightRms);
  const mainRmsValues = raw.frames.map((frame) => {
    if (analysisSource === "left") return frame.leftRms;
    if (analysisSource === "right") return frame.rightRms;
    return Math.max(frame.leftRms, frame.rightRms);
  });

  const vadOptions = {
    silenceThresholdDb: settings.silenceThresholdDb ?? null,
    gapHangoverSec: settings.gapHangoverSec ?? 1.0,
  };
  const vad = detectVoiceActivity(mainRmsValues, vadOptions);
  const leftVad =
    analysisSource === "combined"
      ? detectVoiceActivity(leftRmsValues, vadOptions)
      : null;
  const rightVad =
    analysisSource === "combined" && raw.channelCount >= 2
      ? detectVoiceActivity(rightRmsValues, vadOptions)
      : null;
  const voiceActive = vad.voiceActive.map(
    (active, index) =>
      active ||
      Boolean(leftVad?.voiceActive[index]) ||
      Boolean(rightVad?.voiceActive[index]),
  );

  const peakDb = Math.max(vad.noiseFloorDb + 6, percentile(vad.dbValues, 0.95));
  const dbSpan = Math.max(6, peakDb - vad.noiseFloorDb);

  const relativeLoudness = vad.dbValues.map((db) =>
    Math.max(0, Math.min(1, (db - vad.noiseFloorDb) / dbSpan)),
  );
  const speechContinuity = computeSpeechContinuity(voiceActive);

  const excitement = computeExcitementScores({
    relativeLoudness,
    speechContinuity,
    voiceActive,
    leftRms: leftRmsValues,
    rightRms: rightRmsValues,
    channelCount: raw.channelCount,
    analysisSource,
  });

  const frames: AudioFrame[] = raw.frames.map((rawFrame, i) => {
    const mainRms = mainRmsValues[i];
    const peak =
      analysisSource === "left"
        ? rawFrame.leftPeak
        : analysisSource === "right"
          ? rawFrame.rightPeak
          : Math.max(rawFrame.leftPeak, rawFrame.rightPeak);
    return {
      index: rawFrame.index,
      timeSec: rawFrame.timeSec,
      leftRms: rawFrame.leftRms,
      rightRms: rawFrame.rightRms,
      mainRms,
      leftPeak: rawFrame.leftPeak,
      rightPeak: rawFrame.rightPeak,
      peak,
      db: rmsToDb(mainRms),
      voiceActive: voiceActive[i],
      relativeLoudness: relativeLoudness[i],
      speechContinuity: speechContinuity[i],
      excitement: excitement[i],
    };
  });

  const voiceActiveCount = frames.filter((f) => f.voiceActive).length;
  const voiceActiveRatio =
    frames.length > 0 ? voiceActiveCount / frames.length : 0;
  const meanExcitement =
    frames.length > 0
      ? frames.reduce((sum, f) => sum + f.excitement, 0) / frames.length
      : 0;
  const maxExcitement =
    frames.length > 0
      ? frames.reduce((max, f) => Math.max(max, f.excitement), 0)
      : 0;

  return {
    fileName: raw.fileName,
    durationSec: raw.durationSec,
    sampleRate: raw.sampleRate,
    channelCount: raw.channelCount,
    decoder: raw.decoder,
    analysisSource,
    leftSummary,
    rightSummary,
    noiseFloorDb: vad.noiseFloorDb,
    voiceActiveRatio,
    meanExcitement,
    maxExcitement,
    frames,
  };
}
