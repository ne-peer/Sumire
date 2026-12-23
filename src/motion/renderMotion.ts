import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import { normalizeMotionEvents } from "../csv/serializeCsv";
import { calculateMotionStats, MotionStats } from "../csv/stats";
import { CsvValidationResult, validateMotionEvents } from "../csv/validateCsv";
import type { GeneratorSettings } from "../project/types";
import { scheduleDirections } from "./directionScheduler";
import {
  computeFrameTargetSpeed,
  findBlockAtTime,
  resolveSpeedBounds,
} from "./intensity";
import { rampSpeeds } from "./ramp";
import { RestReason, scheduleRests } from "./restScheduler";
import type { Direction, MotionEvent } from "./types";

export interface MotionFrameTrace {
  index: number;
  timeSec: number;
  baseTargetSpeed: number;
  postRestTargetSpeed: number;
  renderedSpeed: number;
  direction: Direction;
  stimulationLoad: number;
  restReason: RestReason;
}

export interface GenerateMotionInput {
  frames: readonly AudioFrame[];
  blocks: readonly Block[];
  settings: GeneratorSettings;
  durationSec?: number;
}

export interface GenerateMotionResult {
  events: MotionEvent[];
  validation: CsvValidationResult;
  stats: MotionStats;
  frameTrace: MotionFrameTrace[];
}

/**
 * Generates deterministic UFOSA-compatible motion events, validation result,
 * and motion statistics from audio analysis frames, blocks, and settings.
 */
export function generateMotion(
  input: GenerateMotionInput,
): GenerateMotionResult {
  const { frames, blocks, settings } = input;
  const durationSec =
    input.durationSec ??
    (frames.length > 0 ? frames.length * 0.1 : 0);
  const duration100ms = Math.max(0, Math.round(durationSec * 10));

  if (frames.length === 0 || duration100ms <= 0) {
    const events = normalizeMotionEvents([], duration100ms);
    const validation = validateMotionEvents(events, {
      durationSec,
      minDirectionHoldSec: Math.max(1.0, settings.minDirectionHoldSec),
    });
    const stats = calculateMotionStats(events, blocks, durationSec);
    return { events, validation, stats, frameTrace: [] };
  }

  const bounds = resolveSpeedBounds(settings);
  const blocksPerFrame = frames.map((frame) =>
    findBlockAtTime(blocks, frame.timeSec),
  );

  // Layer 1 & 2: block base speed + excitement/progress modulation
  const baseTargetSpeeds = frames.map((frame, i) =>
    computeFrameTargetSpeed({
      frame,
      block: blocksPerFrame[i],
      totalFrames: frames.length,
      bounds,
    }),
  );

  // Layer 3: natural silence & stimulation-load rest scheduling
  const restFrames = scheduleRests({
    frames,
    blocksPerFrame,
    baseTargetSpeeds,
    settings,
    bounds,
  });

  // Layer 4a: smooth speed ramping (~0.4 s intervals)
  const rampedSpeeds = rampSpeeds({
    restFrames,
    blocksPerFrame,
    settings,
    bounds,
  });

  // Layer 4b: direction scheduling (>= 1.0 s hold, boundary-preferring)
  const directions = scheduleDirections({
    frames,
    restFrames,
    rampedSpeeds,
    blocksPerFrame,
    settings,
  });

  const frameTrace: MotionFrameTrace[] = frames.map((frame, i) => ({
    index: frame.index,
    timeSec: frame.timeSec,
    baseTargetSpeed: baseTargetSpeeds[i],
    postRestTargetSpeed: restFrames[i].targetSpeed,
    renderedSpeed: rampedSpeeds[i],
    direction: directions[i],
    stimulationLoad: restFrames[i].stimulationLoad,
    restReason: restFrames[i].restReason,
  }));

  // Layer 5: emit state-change MotionEvents & ensure final stop row within duration
  const rawEvents: MotionEvent[] = [];
  const activeLimit = Math.min(frames.length, duration100ms);
  for (let i = 0; i < activeLimit; i += 1) {
    const speed = rampedSpeeds[i];
    const direction = directions[i];
    rawEvents.push({ time100ms: i, direction, speed });
  }

  const events = normalizeMotionEvents(rawEvents, duration100ms);
  const validation = validateMotionEvents(events, {
    durationSec,
    minDirectionHoldSec: Math.max(1.0, settings.minDirectionHoldSec),
  });
  const stats = calculateMotionStats(events, blocks, durationSec);

  return {
    events,
    validation,
    stats,
    frameTrace,
  };
}
