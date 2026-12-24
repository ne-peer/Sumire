import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import type { GeneratorSettings } from "../project/types";
import type { RestScheduleFrame } from "./restScheduler";
import { Direction, MIN_DIRECTION_HOLD_100MS } from "./types";
import { createSeededRandom } from "./seededRandom";

function computeTargetHoldFrames(
  baseTargetFrames: number,
  minHoldFrames: number,
  speed: number,
  block: Block | null,
): number {
  if (speed <= 35 || block?.type === "tease") {
    return Math.max(minHoldFrames, Math.round(baseTargetFrames * 1.25));
  }
  if (speed > 60 || block?.type === "finish" || block?.type === "climax") {
    // Keep finish holds moderate (typically 2-5s), never rapid 0.5s reversals
    return Math.max(minHoldFrames * 2, Math.round(baseTargetFrames * 0.75));
  }
  return Math.max(minHoldFrames, baseTargetFrames);
}

/**
 * Schedules rotation direction for every 100 ms frame:
 * - Strictly enforces >= 1.0 second minimum active direction hold.
 * - Prefers reversals at phrase boundaries, silence/rests, or speed troughs.
 */
export function scheduleDirections(params: {
  frames: readonly AudioFrame[];
  restFrames: readonly RestScheduleFrame[];
  rampedSpeeds: readonly number[];
  blocksPerFrame: readonly (Block | null)[];
  settings: GeneratorSettings;
  seed?: number;
}): Direction[] {
  const { frames, restFrames, rampedSpeeds, blocksPerFrame, settings } = params;
  const n = rampedSpeeds.length;
  if (n === 0) {
    return [];
  }

  const minHoldFrames = Math.max(
    MIN_DIRECTION_HOLD_100MS,
    Math.round(settings.minDirectionHoldSec * 10),
  );
  const baseTargetHoldFrames = Math.max(
    minHoldFrames,
    Math.round(settings.targetDirectionHoldSec * 10),
  );

  const directions = new Array<Direction>(n).fill(0);
  let currentDir: Direction = 0;
  let hasHadActive = false;
  let wasStopped = true;
  let activeHoldFrames = 0;
  const rng = createSeededRandom(params.seed ?? settings.motionSeed);
  let targetHoldFrames = baseTargetHoldFrames;

  for (let i = 0; i < n; i += 1) {
    const speed = rampedSpeeds[i];
    if (speed <= 0) {
      directions[i] = currentDir;
      wasStopped = true;
      activeHoldFrames = 0;
      continue;
    }

    if (wasStopped) {
      if (hasHadActive) {
        currentDir = currentDir === 0 ? 1 : 0;
      }
      hasHadActive = true;
      wasStopped = false;
      activeHoldFrames = 1;
      const block = blocksPerFrame[i];
      const base = computeTargetHoldFrames(
        baseTargetHoldFrames,
        minHoldFrames,
        speed,
        block,
      );
      targetHoldFrames = Math.max(
        minHoldFrames,
        Math.round(base * rng.range(0.65, 1.35)),
      );
      if (rng.next() < 0.12) {
        targetHoldFrames = Math.max(
          targetHoldFrames,
          Math.round(base * 1.5),
        );
      }
      directions[i] = currentDir;
      continue;
    }

    const block = blocksPerFrame[i];
    const prevBlock = i > 0 ? blocksPerFrame[i - 1] : block;
    const isBlockBoundary = prevBlock !== null && block?.id !== prevBlock.id;
    const isSpeedTrough = i > 0 && speed < rampedSpeeds[i - 1];
    const isBoundary = restFrames[i]?.isBoundary ?? false;
    const isSilenceBridge = !frames[i].voiceActive;
    const isPreferredPoint =
      isBoundary || isSpeedTrough || isSilenceBridge || isBlockBoundary;

    const maxHoldFrames = Math.max(
      minHoldFrames + 5,
      Math.round(targetHoldFrames * 1.35),
    );

    // Avoid flipping right before an imminent stop or track end (< minHoldFrames)
    let stopSoon = i + minHoldFrames > n;
    if (!stopSoon) {
      for (let look = 1; look < minHoldFrames && i + look < n; look += 1) {
        if (rampedSpeeds[i + look] <= 0) {
          stopSoon = true;
          break;
        }
      }
    }

    const canFlip = activeHoldFrames >= minHoldFrames && !stopSoon;
    const shouldFlip =
      canFlip &&
      ((activeHoldFrames >= targetHoldFrames && isPreferredPoint) ||
        activeHoldFrames >= maxHoldFrames ||
        (activeHoldFrames >= Math.round(minHoldFrames * 1.5) &&
          (isSilenceBridge || isBlockBoundary)));

    if (shouldFlip) {
      currentDir = currentDir === 0 ? 1 : 0;
      activeHoldFrames = 1;
    } else {
      activeHoldFrames += 1;
    }

    directions[i] = currentDir;
  }

  return directions;
}
