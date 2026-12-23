export const MIN_DB = -100;

export function rmsToDb(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 1e-5) {
    return MIN_DB;
  }
  return Math.max(MIN_DB, 20 * Math.log10(rms));
}

export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) {
    return MIN_DB;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const clampedP = Math.max(0, Math.min(1, p));
  const idx = (sorted.length - 1) * clampedP;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) {
    return sorted[lo];
  }
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export interface VoiceActivityOptions {
  /** Manual threshold in dB, or null for automatic track-relative estimation. */
  silenceThresholdDb?: number | null;
  /** Hangover duration in seconds to bridge brief pauses. */
  gapHangoverSec?: number;
}

export interface VoiceActivityResult {
  dbValues: number[];
  voiceActive: boolean[];
  noiseFloorDb: number;
  thresholdDb: number;
}

/**
 * Classifies 100 ms frames as voice-active or silent using track-relative
 * noise-floor estimation, hysteresis, and hangover.
 * When uncertain, prefers classifying as voice-active.
 */
export function detectVoiceActivity(
  rmsValues: readonly number[],
  options: VoiceActivityOptions = {},
): VoiceActivityResult {
  const dbValues = rmsValues.map(rmsToDb);
  if (dbValues.length === 0) {
    return {
      dbValues,
      voiceActive: [],
      noiseFloorDb: MIN_DB,
      thresholdDb: -50,
    };
  }

  const noiseFloorDb = percentile(dbValues, 0.15);
  const speechLevelDb = percentile(dbValues, 0.8);

  let enterDb: number;
  if (
    options.silenceThresholdDb !== undefined &&
    options.silenceThresholdDb !== null &&
    Number.isFinite(options.silenceThresholdDb)
  ) {
    enterDb = options.silenceThresholdDb;
  } else if (speechLevelDb <= -48) {
    // Quiet track or sparse speech: keep threshold above the noise floor
    enterDb = Math.max(-45, noiseFloorDb + 6);
  } else if (speechLevelDb - noiseFloorDb < 12) {
    // Continuous speech with little silence: avoid cutting off quieter speech
    enterDb = Math.min(-42, speechLevelDb - 12);
  } else {
    const adaptive = noiseFloorDb + Math.max(6, (speechLevelDb - noiseFloorDb) * 0.22);
    enterDb = Math.max(-65, Math.min(-18, adaptive, speechLevelDb - 8));
  }

  const exitDb = enterDb - 4; // 4 dB hysteresis
  const hangoverFrames = Math.max(
    0,
    Math.round((options.gapHangoverSec ?? 1.0) * 10),
  );

  const voiceActive: boolean[] = new Array(dbValues.length).fill(false);
  let active = false;
  let hangoverRemaining = 0;

  for (let i = 0; i < dbValues.length; i += 1) {
    const db = dbValues[i];
    if (active) {
      if (db >= exitDb) {
        hangoverRemaining = hangoverFrames;
        voiceActive[i] = true;
      } else if (hangoverRemaining > 0) {
        hangoverRemaining -= 1;
        voiceActive[i] = true;
      } else {
        active = false;
        voiceActive[i] = false;
      }
    } else if (db >= enterDb) {
      active = true;
      hangoverRemaining = hangoverFrames;
      voiceActive[i] = true;
    }
  }

  return {
    dbValues,
    voiceActive,
    noiseFloorDb,
    thresholdDb: enterDb,
  };
}

/**
 * Computes local speech continuity (0..1) over a centered moving window.
 */
export function computeSpeechContinuity(
  voiceActive: readonly boolean[],
  windowRadiusFrames = 15,
): number[] {
  const n = voiceActive.length;
  if (n === 0) {
    return [];
  }

  const result = new Array<number>(n);
  let activeCount = 0;
  let winStart = 0;
  let winEnd = -1;

  for (let i = 0; i < n; i += 1) {
    const targetStart = Math.max(0, i - windowRadiusFrames);
    const targetEnd = Math.min(n - 1, i + windowRadiusFrames);

    while (winEnd < targetEnd) {
      winEnd += 1;
      if (voiceActive[winEnd]) {
        activeCount += 1;
      }
    }
    while (winStart < targetStart) {
      if (voiceActive[winStart]) {
        activeCount -= 1;
      }
      winStart += 1;
    }

    result[i] = activeCount / (winEnd - winStart + 1);
  }

  return result;
}
