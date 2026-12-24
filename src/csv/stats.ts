import { Block, BLOCK_TYPES, BlockType } from "../blocks/types";
import { Direction, MotionEvent } from "../motion/types";

export interface BlockTypeStats {
  durationSec: number;
  ratio: number;
}

export interface MotionStats {
  audioDurationSec: number;
  blockStats: Record<BlockType, BlockTypeStats>;
  activeTimeSec: number;
  activeRatio: number;
  restTimeSec: number;
  restRatio: number;
  meanSpeed: number;
  medianSpeed: number;
  maxSpeed: number;
  directionFlipCount: number;
  medianDirectionHoldSec: number;
  minDirectionHoldSec: number;
  longestContinuousActiveRunSec: number;
  restCount: number;
  csvRowCount: number;
}

function median(values: readonly number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function weightedMedian(
  samples: readonly { value: number; weight: number }[],
): number {
  if (samples.length === 0) {
    return 0;
  }
  const sorted = [...samples].sort((a, b) => a.value - b.value);
  const totalWeight = sorted.reduce((sum, s) => sum + s.weight, 0);
  if (totalWeight <= 0) {
    return 0;
  }

  const half = totalWeight / 2;
  let cumulative = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    cumulative += sorted[i].weight;
    if (cumulative >= half) {
      return sorted[i].value;
    }
  }
  return sorted[sorted.length - 1].value;
}

function computeBlockStats(
  blocks: readonly Block[],
  durationSec: number,
): Record<BlockType, BlockTypeStats> {
  const totals: Record<BlockType, number> = {
    stop: 0,
    tease: 0,
    normal: 0,
    climax: 0,
    finish: 0,
  };

  for (const block of blocks) {
    const dur = Math.max(0, block.endSec - block.startSec);
    totals[block.type] += dur;
  }

  const result = {} as Record<BlockType, BlockTypeStats>;
  for (const type of BLOCK_TYPES) {
    result[type] = {
      durationSec: totals[type],
      ratio: durationSec > 0 ? totals[type] / durationSec : 0,
    };
  }
  return result;
}

/**
 * Calculates summary statistics from motion events, blocks, and track duration.
 */
export function calculateMotionStats(
  events: readonly MotionEvent[],
  blocks: readonly Block[],
  durationSec: number,
): MotionStats {
  const safeDurationSec =
    Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const duration100ms = Math.round(safeDurationSec * 10);
  const blockStats = computeBlockStats(blocks, safeDurationSec);

  if (events.length === 0 || duration100ms <= 0) {
    return {
      audioDurationSec: safeDurationSec,
      blockStats,
      activeTimeSec: 0,
      activeRatio: 0,
      restTimeSec: safeDurationSec,
      restRatio: safeDurationSec > 0 ? 1 : 0,
      meanSpeed: 0,
      medianSpeed: 0,
      maxSpeed: 0,
      directionFlipCount: 0,
      medianDirectionHoldSec: 0,
      minDirectionHoldSec: 0,
      longestContinuousActiveRunSec: 0,
      restCount: 0,
      csvRowCount: events.length,
    };
  }

  let active100ms = 0;
  let speedWeightedSum = 0;
  let maxSpeed = 0;
  const speedSamples: { value: number; weight: number }[] = [];

  let directionFlipCount = 0;
  let lastActiveDirection: Direction | null = null;

  // Track continuous same-direction active runs and continuous active runs
  let currentDirHold100ms = 0;
  let currentDir: Direction | null = null;
  const directionHolds100ms: number[] = [];

  let currentActiveRun100ms = 0;
  let longestActiveRun100ms = 0;

  let hasStartedActive = false;
  let inInternalRest = false;
  let restCount = 0;

  for (let i = 0; i < events.length; i += 1) {
    const curr = events[i];
    const nextTime =
      i + 1 < events.length ? events[i + 1].time100ms : duration100ms;
    const span100ms = Math.max(0, nextTime - curr.time100ms);

    if (curr.speed > 0 && span100ms > 0) {
      if (inInternalRest) {
        restCount += 1;
        inInternalRest = false;
      }
      hasStartedActive = true;

      active100ms += span100ms;
      speedWeightedSum += curr.speed * span100ms;
      if (curr.speed > maxSpeed) {
        maxSpeed = curr.speed;
      }
      speedSamples.push({ value: curr.speed, weight: span100ms });

      currentActiveRun100ms += span100ms;
      if (currentActiveRun100ms > longestActiveRun100ms) {
        longestActiveRun100ms = currentActiveRun100ms;
      }

      if (
        lastActiveDirection !== null &&
        curr.direction !== lastActiveDirection
      ) {
        directionFlipCount += 1;
      }
      lastActiveDirection = curr.direction;

      if (currentDir === null) {
        currentDir = curr.direction;
        currentDirHold100ms = span100ms;
      } else if (curr.direction === currentDir) {
        currentDirHold100ms += span100ms;
      } else {
        directionHolds100ms.push(currentDirHold100ms);
        currentDir = curr.direction;
        currentDirHold100ms = span100ms;
      }
    } else if (curr.speed === 0) {
      if (currentDir !== null && currentDirHold100ms > 0) {
        directionHolds100ms.push(currentDirHold100ms);
        currentDir = null;
        currentDirHold100ms = 0;
      }
      currentActiveRun100ms = 0;

      if (hasStartedActive && span100ms > 0) {
        inInternalRest = true;
      }
    }
  }

  if (currentDir !== null && currentDirHold100ms > 0) {
    directionHolds100ms.push(currentDirHold100ms);
  }

  const activeTimeSec = active100ms / 10;
  const restTimeSec = Math.max(0, safeDurationSec - activeTimeSec);
  const directionHoldSecs = directionHolds100ms.map((h) => h / 10);

  return {
    audioDurationSec: safeDurationSec,
    blockStats,
    activeTimeSec,
    activeRatio: Math.min(1, activeTimeSec / safeDurationSec),
    restTimeSec,
    restRatio: Math.min(1, restTimeSec / safeDurationSec),
    meanSpeed: active100ms > 0 ? speedWeightedSum / active100ms : 0,
    medianSpeed: weightedMedian(speedSamples),
    maxSpeed,
    directionFlipCount,
    medianDirectionHoldSec: median(directionHoldSecs),
    minDirectionHoldSec:
      directionHoldSecs.length > 0 ? Math.min(...directionHoldSecs) : 0,
    longestContinuousActiveRunSec: longestActiveRun100ms / 10,
    restCount,
    csvRowCount: events.length,
  };
}
