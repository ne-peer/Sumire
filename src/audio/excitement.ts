import { rmsToDb } from "./voiceActivity";
import type { AnalysisSource } from "../project/types";

export interface ExcitementInputs {
  relativeLoudness: readonly number[];
  speechContinuity: readonly number[];
  voiceActive: readonly boolean[];
  leftRms: readonly number[];
  rightRms: readonly number[];
  channelCount: number;
  analysisSource?: AnalysisSource;
  smoothingRadiusFrames?: number;
}

function smoothSeries(values: readonly number[], radius: number): number[] {
  const n = values.length;
  if (n === 0 || radius <= 0) {
    return [...values];
  }

  const out = new Array<number>(n);
  let sum = 0;
  let winStart = 0;
  let winEnd = -1;

  for (let i = 0; i < n; i += 1) {
    const targetStart = Math.max(0, i - radius);
    const targetEnd = Math.min(n - 1, i + radius);

    while (winEnd < targetEnd) {
      winEnd += 1;
      sum += values[winEnd];
    }
    while (winStart < targetStart) {
      sum -= values[winStart];
      winStart += 1;
    }

    out[i] = sum / (winEnd - winStart + 1);
  }

  return out;
}

/**
 * Produces a smoothed 0..1 excitement score over several seconds so speed
 * does not jump with instantaneous loudness.
 */
export function computeExcitementScores(inputs: ExcitementInputs): number[] {
  const {
    relativeLoudness,
    speechContinuity,
    voiceActive,
    leftRms,
    rightRms,
    channelCount,
    analysisSource = "combined",
    smoothingRadiusFrames = 30, // +/- 3.0s (~6s window)
  } = inputs;

  const n = relativeLoudness.length;
  if (n === 0) {
    return [];
  }

  const rawScores = new Array<number>(n);

  for (let i = 0; i < n; i += 1) {
    const loudness = relativeLoudness[i];
    const continuity = speechContinuity[i] ?? 0;
    const prevLoudness = i > 0 ? relativeLoudness[i - 1] : loudness;
    const onset = Math.max(0, Math.min(1, (loudness - prevLoudness) * 2.5));

    let simultaneous = 0;
    if (channelCount >= 2 && analysisSource === "combined") {
      const leftDb = rmsToDb(leftRms[i]);
      const rightDb = rmsToDb(rightRms[i]);
      if (leftDb > -48 && rightDb > -48) {
        simultaneous = 1;
      }
    }

    const trackProgress = n > 1 ? i / (n - 1) : 0;
    const activeFactor = voiceActive[i] ? 1 : 0.35;

    const combined =
      (loudness * 0.42 +
        continuity * 0.25 +
        onset * 0.08 +
        simultaneous * 0.1 +
        trackProgress * 0.15) *
      activeFactor;

    rawScores[i] = Math.max(0, Math.min(1, combined));
  }

  return smoothSeries(rawScores, smoothingRadiusFrames).map((v) =>
    Math.max(0, Math.min(1, v)),
  );
}
