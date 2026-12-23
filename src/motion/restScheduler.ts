import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import type { GeneratorSettings } from "../project/types";
import { clamp, SpeedBounds } from "./intensity";
import { createSeededRandom } from "./seededRandom";

export type RestReason = "none" | "stop-block" | "silence" | "stimulation-load";

export interface RestScheduleFrame {
  index: number;
  targetSpeed: number;
  isStopped: boolean;
  restReason: RestReason;
  stimulationLoad: number;
  isBoundary: boolean;
}

/**
 * Consistent stimulation-load rate (units per second) across all block types.
 * - Low speeds (<= 26) gently decay load so weak teasing can run without stops.
 * - Speed ~30 reaches threshold 100 in ~85s.
 * - Speed ~50 reaches threshold 100 in ~36s.
 * - Speed ~80 reaches threshold 100 in ~15s.
 */
export function computeStimulationLoadRatePerSec(speed: number): number {
  if (speed <= 0) {
    return 0;
  }
  if (speed <= 26) {
    return -1.5;
  }
  const normalized = Math.max(0, (speed - 25) / 55);
  return 1.0 + 5.7 * Math.pow(normalized, 1.45);
}

/**
 * Precomputes the duration (in 100 ms frames) of each contiguous silence run
 * so short speech gaps can be distinguished from sustained silence.
 */
function computeSilenceRunLengths(frames: readonly AudioFrame[]): number[] {
  const n = frames.length;
  const runLengthAt = new Array<number>(n).fill(0);
  let i = 0;

  while (i < n) {
    if (frames[i].voiceActive) {
      i += 1;
      continue;
    }
    let j = i;
    while (j < n && !frames[j].voiceActive) {
      j += 1;
    }
    const len = j - i;
    for (let k = i; k < j; k += 1) {
      runLengthAt[k] = len;
    }
    i = j;
  }

  return runLengthAt;
}

function isPhraseBoundaryFrame(
  frames: readonly AudioFrame[],
  index: number,
): boolean {
  const curr = frames[index];
  if (!curr.voiceActive) {
    return true;
  }
  if (index > 0 && frames[index - 1].voiceActive && !curr.voiceActive) {
    return true;
  }
  if (index > 0 && !frames[index - 1].voiceActive && curr.voiceActive) {
    return true;
  }
  // Local relative-loudness dip inside continuous speech
  if (index > 0 && index + 1 < frames.length) {
    const prevL = frames[index - 1].relativeLoudness;
    const nextL = frames[index + 1].relativeLoudness;
    if (
      curr.relativeLoudness <= prevL &&
      curr.relativeLoudness <= nextL &&
      curr.relativeLoudness < 0.35
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Schedules rests from stop blocks, natural silence, and cumulative stimulation load.
 */
export function scheduleRests(params: {
  frames: readonly AudioFrame[];
  blocksPerFrame: readonly (Block | null)[];
  baseTargetSpeeds: readonly number[];
  settings: GeneratorSettings;
  bounds: SpeedBounds;
  seed?: number;
}): RestScheduleFrame[] {
  const { frames, blocksPerFrame, baseTargetSpeeds, settings, bounds } = params;
  const n = frames.length;
  if (n === 0) {
    return [];
  }

  const dtSec = 0.1;
  const threshold = Math.max(10, settings.stimulationLoadThreshold);
  const rng = createSeededRandom(params.seed ?? settings.motionSeed);
  let cycleThreshold = threshold * rng.range(0.8, 1.2);
  let forcedRestFrames = 0;
  let restRecoveryPerSec = 0;
  const silenceStopFrames = Math.max(
    0,
    Math.round(settings.silenceStopDurationSec * 10),
  );
  const minHoldFrames = Math.max(
    10,
    Math.round(settings.minDirectionHoldSec * 10),
  );

  const silenceRunLengthAt = computeSilenceRunLengths(frames);
  const result = new Array<RestScheduleFrame>(n);

  let load = 0;
  let forcedRestRemaining = 0;
  let consecutiveSilence = 0;

  const startForcedRestCycle = () => {
    cycleThreshold = threshold * rng.range(0.8, 1.2);
    const triangular01 =
      (rng.next() + rng.next()) / 2;
    const guide = Math.max(0.5, settings.forcedRestDurationSec);
    const variedDuration = Math.min(
      3.2,
      Math.max(1.2, guide + (triangular01 - 0.5) * 2.0),
    );
    forcedRestFrames = Math.max(5, Math.round(variedDuration * 10));
    restRecoveryPerSec =
      (cycleThreshold * 0.65) / (forcedRestFrames * dtSec);
  };

  // Helper: remaining consecutive non-stop frames after index `i`
  const remainingNonStopFramesAfter = (idx: number): number => {
    let count = 0;
    for (let j = idx + 1; j < n && count < minHoldFrames; j += 1) {
      const b = blocksPerFrame[j];
      if (!b || b.type === "stop" || baseTargetSpeeds[j] <= 0) {
        break;
      }
      count += 1;
    }
    return count;
  };

  for (let i = 0; i < n; i += 1) {
    const frame = frames[i];
    const block = blocksPerFrame[i];
    const baseSpeed = baseTargetSpeeds[i];
    const isBoundary = isPhraseBoundaryFrame(frames, i);

    if (!block || block.type === "stop" || baseSpeed <= 0) {
      forcedRestRemaining = 0;
      consecutiveSilence = 0;
      load = Math.max(0, load - restRecoveryPerSec * dtSec);
      result[i] = {
        index: i,
        targetSpeed: 0,
        isStopped: true,
        restReason: "stop-block",
        stimulationLoad: load,
        isBoundary: true,
      };
      continue;
    }

    if (forcedRestRemaining > 0) {
      forcedRestRemaining -= 1;
      if (
        forcedRestRemaining === 0 &&
        remainingNonStopFramesAfter(i) < minHoldFrames
      ) {
        // Avoid starting a tiny <1.0s active blip right before a stop block or track end
        forcedRestRemaining = remainingNonStopFramesAfter(i);
      }
      consecutiveSilence = frame.voiceActive ? 0 : consecutiveSilence + 1;
      load = Math.max(0, load - restRecoveryPerSec * dtSec);
      result[i] = {
        index: i,
        targetSpeed: 0,
        isStopped: true,
        restReason: "stimulation-load",
        stimulationLoad: load,
        isBoundary,
      };
      continue;
    }

    // Natural silence handling:
    // Short gaps (< silenceStopFrames) are bridged at reduced speed;
    // longer gaps stop once the configured silence duration has elapsed.
    if (!frame.voiceActive) {
      consecutiveSilence += 1;
      if (
        silenceRunLengthAt[i] >= silenceStopFrames &&
        consecutiveSilence > silenceStopFrames
      ) {
        load = Math.max(0, load - restRecoveryPerSec * dtSec);
        result[i] = {
          index: i,
          targetSpeed: 0,
          isStopped: true,
          restReason: "silence",
          stimulationLoad: load,
          isBoundary: true,
        };
        continue;
      }

      // Bridge gap at reduced speed (prefer moving over awkward stopping)
      const bridgedSpeed = clamp(
        Math.round(baseSpeed * 0.72),
        bounds.absMin,
        bounds.absMax,
      );
      const loadRate = computeStimulationLoadRatePerSec(bridgedSpeed);
      load = Math.max(0, load + loadRate * dtSec);

      if (load >= cycleThreshold || (load >= cycleThreshold * 0.88 && isBoundary)) {
        startForcedRestCycle();
        forcedRestRemaining = forcedRestFrames - 1;
        load = Math.max(0, load - restRecoveryPerSec * dtSec);
        result[i] = {
          index: i,
          targetSpeed: 0,
          isStopped: true,
          restReason: "stimulation-load",
          stimulationLoad: load,
          isBoundary,
        };
        continue;
      }

      result[i] = {
        index: i,
        targetSpeed: bridgedSpeed,
        isStopped: false,
        restReason: "none",
        stimulationLoad: load,
        isBoundary,
      };
      continue;
    }

    consecutiveSilence = 0;

    // Trigger forced rest cleanly at phrase boundary when approaching limit,
    // or immediately when reaching the stimulation-load threshold.
    if (load >= cycleThreshold || (load >= cycleThreshold * 0.88 && isBoundary)) {
      startForcedRestCycle();
      forcedRestRemaining = forcedRestFrames - 1;
      load = Math.max(0, load - restRecoveryPerSec * dtSec);
      result[i] = {
        index: i,
        targetSpeed: 0,
        isStopped: true,
        restReason: "stimulation-load",
        stimulationLoad: load,
        isBoundary,
      };
      continue;
    }

    const loadRate = computeStimulationLoadRatePerSec(baseSpeed);
    load = Math.max(0, load + loadRate * dtSec);

    result[i] = {
      index: i,
      targetSpeed: baseSpeed,
      isStopped: false,
      restReason: "none",
      stimulationLoad: load,
      isBoundary,
    };
  }

  return result;
}
