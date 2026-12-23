import type { Block } from "../blocks/types";
import type { GeneratorSettings } from "../project/types";
import { clamp, SpeedBounds } from "./intensity";
import type { RestScheduleFrame } from "./restScheduler";
import { createSeededRandom } from "./seededRandom";

// Gentle deterministic oscillation pattern (steps of ~2 around target speed)
const RAMP_WAVE_FACTORS = [0, 0.4, 0.8, 0.4, 0, -0.4, -0.8, -0.4] as const;

/**
 * Applies smooth speed ramping at `settings.rampIntervalSec` (~0.4 s) intervals
 * while active, avoiding frame-by-frame (100 ms) jitter.
 * Immediate speed changes are allowed at stop/rest and block boundaries.
 */
export function rampSpeeds(params: {
  restFrames: readonly RestScheduleFrame[];
  blocksPerFrame: readonly (Block | null)[];
  settings: GeneratorSettings;
  bounds: SpeedBounds;
  seed?: number;
}): number[] {
  const { restFrames, blocksPerFrame, settings, bounds } = params;
  const n = restFrames.length;
  if (n === 0) {
    return [];
  }

  const rampIntervalFrames = Math.max(
    1,
    Math.round(settings.rampIntervalSec * 10),
  );
  const rampAmplitude = Math.max(0, Math.round(settings.rampAmplitude));
  const maxSlewPerTick = 4;

  const speeds = new Array<number>(n).fill(0);
  let prevRenderedSpeed = 0;
  let currentBaseSpeed = 0;
  let activeTicks = 0;
  let waveTick = 0;
  let prevBlockId: string | null = null;
  const rng = createSeededRandom(params.seed ?? settings.motionSeed);

  for (let i = 0; i < n; i += 1) {
    const rf = restFrames[i];
    const block = blocksPerFrame[i];
    const blockId = block?.id ?? null;

    if (rf.isStopped || rf.targetSpeed <= 0) {
      speeds[i] = 0;
      prevRenderedSpeed = 0;
      currentBaseSpeed = 0;
      activeTicks = 0;
      waveTick = 0;
      prevBlockId = blockId;
      continue;
    }

    const target = rf.targetSpeed;
    const isResuming = prevRenderedSpeed === 0;
    const isBlockBoundary = prevBlockId !== null && blockId !== prevBlockId;
    const isSharpBridgeDrop = target <= currentBaseSpeed - 6 && rf.isBoundary;

    // Preserve normal [30..80] bounds unless target intentionally entered 20..29 or 81..90
    const minAllowed =
      target >= bounds.normalMin ? bounds.normalMin : bounds.absMin;
    const maxAllowed =
      target <= bounds.normalMax ? bounds.normalMax : bounds.absMax;

    if (isResuming || isBlockBoundary || isSharpBridgeDrop) {
      currentBaseSpeed = target;
      activeTicks = 1;
      waveTick = 0;
      const rendered = clamp(Math.round(currentBaseSpeed), minAllowed, maxAllowed);
      speeds[i] = rendered;
      prevRenderedSpeed = rendered;
      prevBlockId = blockId;
      continue;
    }

    if (activeTicks % rampIntervalFrames === 0) {
      const delta = target - currentBaseSpeed;
      if (Math.abs(delta) <= maxSlewPerTick) {
        currentBaseSpeed = target;
      } else {
        currentBaseSpeed += Math.sign(delta) * maxSlewPerTick;
      }

      waveTick = (waveTick + 1) % RAMP_WAVE_FACTORS.length;
      const waveOffset = Math.round(RAMP_WAVE_FACTORS[waveTick] * rampAmplitude);
      const seededOffset = rng.integer(-2, 2);
      const rendered = clamp(
        Math.round(currentBaseSpeed + waveOffset + seededOffset),
        minAllowed,
        maxAllowed,
      );
      speeds[i] = rendered;
      prevRenderedSpeed = rendered;
    } else {
      // Hold speed steady between 0.4 s ramp ticks to avoid 100 ms jitter
      speeds[i] = prevRenderedSpeed;
    }

    activeTicks += 1;
    prevBlockId = blockId;
  }

  return speeds;
}
