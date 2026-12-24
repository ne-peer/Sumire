import type { AudioFrame } from "../audio/types";
import type { Block, BlockType } from "../blocks/types";
import type { GeneratorSettings } from "../project/types";
import { SPEED_LIMITS } from "./types";

export interface SpeedBounds {
  absMin: number;
  absMax: number;
  normalMin: number;
  normalMax: number;
}

export const BLOCK_SPEED_RANGES: Record<
  Exclude<BlockType, "stop">,
  { min: number; max: number }
> = {
  tease: { min: 30, max: 45 },
  normal: { min: 40, max: 60 },
  climax: { min: 60, max: 80 },
  finish: { min: 60, max: 80 },
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Resolves safe speed bounds respecting hard 20-90 limits.
 */
export function resolveSpeedBounds(settings: GeneratorSettings): SpeedBounds {
  const absMin = clamp(
    Math.round(settings.absoluteSpeedMin),
    SPEED_LIMITS.absoluteMin,
    SPEED_LIMITS.absoluteMax,
  );
  const absMax = clamp(
    Math.round(settings.absoluteSpeedMax),
    absMin,
    SPEED_LIMITS.absoluteMax,
  );
  const normalMin = clamp(
    Math.round(settings.normalSpeedMin),
    absMin,
    absMax,
  );
  const normalMax = clamp(
    Math.round(settings.normalSpeedMax),
    normalMin,
    absMax,
  );

  return { absMin, absMax, normalMin, normalMax };
}

/**
 * Finds the block covering `timeSec`. Falls back to the closest block if needed.
 */
export function findBlockAtTime(
  blocks: readonly Block[],
  timeSec: number,
): Block | null {
  if (blocks.length === 0) {
    return null;
  }

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (timeSec >= block.startSec && timeSec < block.endSec) {
      return block;
    }
  }

  if (timeSec < blocks[0].startSec) {
    return blocks[0];
  }
  return blocks[blocks.length - 1];
}

/**
 * Computes target speed (integer) for a single 100 ms frame before rest/ramp layers.
 *
 * - `stop` blocks always return 0.
 * - Normal speed output stays within [normalMin, normalMax] (default 30-80).
 * - 20-29 is reserved for weak teasing or intro inside `tease` blocks.
 * - 81-90 is reserved for clear peaks inside `finish` blocks.
 */
export function computeFrameTargetSpeed(params: {
  frame: AudioFrame;
  block: Block | null;
  totalFrames: number;
  bounds: SpeedBounds;
}): number {
  const { frame, block, totalFrames, bounds } = params;
  if (!block || block.type === "stop") {
    return 0;
  }

  const blockSpan = Math.max(0.1, block.endSec - block.startSec);
  const blockProgress = clamp((frame.timeSec - block.startSec) / blockSpan, 0, 1);
  const trackProgress =
    totalFrames > 1 ? clamp(frame.index / (totalFrames - 1), 0, 1) : 0;
  const excitement = clamp(frame.excitement, 0, 1);

  const combined = clamp(
    excitement * 0.65 + blockProgress * 0.2 + trackProgress * 0.15,
    0,
    1,
  );

  if (block.type === "tease") {
    // 20-29 reserved only for weak teasing or intro (low combined intensity)
    if (combined < 0.2 && bounds.absMin < bounds.normalMin) {
      const t = combined / 0.2;
      const lowMin = Math.max(bounds.absMin, 24);
      const lowMax = Math.min(bounds.normalMin - 1, 29);
      const raw = lowMin + (lowMax - lowMin) * t;
      return clamp(Math.round(raw), bounds.absMin, bounds.absMax);
    }

    const rangeMin = clamp(BLOCK_SPEED_RANGES.tease.min, bounds.normalMin, bounds.normalMax);
    const rangeMax = clamp(BLOCK_SPEED_RANGES.tease.max, rangeMin, bounds.normalMax);
    const t = clamp((combined - 0.2) / 0.8, 0, 1);
    return clamp(
      Math.round(rangeMin + (rangeMax - rangeMin) * t),
      bounds.normalMin,
      bounds.normalMax,
    );
  }

  if (block.type === "normal") {
    const rangeMin = clamp(BLOCK_SPEED_RANGES.normal.min, bounds.normalMin, bounds.normalMax);
    const rangeMax = clamp(BLOCK_SPEED_RANGES.normal.max, rangeMin, bounds.normalMax);
    return clamp(
      Math.round(rangeMin + (rangeMax - rangeMin) * combined),
      bounds.normalMin,
      bounds.normalMax,
    );
  }

  // `finish` block: normal gradient 60-80, with 81-90 reserved only for clear peaks
  if (
    excitement >= 0.8 &&
    combined >= 0.78 &&
    bounds.absMax > bounds.normalMax
  ) {
    const peakT = clamp((combined - 0.78) / 0.22, 0, 1);
    const highMin = Math.min(bounds.absMax, bounds.normalMax + 1);
    const highMax = Math.min(bounds.absMax, 88);
    return clamp(
      Math.round(highMin + (highMax - highMin) * peakT),
      bounds.absMin,
      bounds.absMax,
    );
  }

  const rangeMin = clamp(BLOCK_SPEED_RANGES.finish.min, bounds.normalMin, bounds.normalMax);
  const rangeMax = clamp(BLOCK_SPEED_RANGES.finish.max, rangeMin, bounds.normalMax);
  return clamp(
    Math.round(rangeMin + (rangeMax - rangeMin) * combined),
    bounds.normalMin,
    bounds.normalMax,
  );
}
