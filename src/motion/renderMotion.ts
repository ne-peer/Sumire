import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import {
  cloneBuiltInDefinitions,
  STOP_DEFINITION_ID,
  type BlockDefinition,
  type BlockPattern,
} from "../blocks/definitions";
import { normalizeMotionEvents } from "../csv/serializeCsv";
import { calculateMotionStats, type MotionStats } from "../csv/stats";
import { validateMotionEvents, type CsvValidationResult } from "../csv/validateCsv";
import type { GeneratorSettings } from "../project/types";
import { createSeededRandom } from "./seededRandom";
import {
  deriveScheduledRestCount,
  reversalIntervalSec,
} from "../blocks/definitions";
import type { Direction, MotionEvent } from "./types";

export type MotionRestReason =
  | "none"
  | "stop-block"
  | "silence"
  | "scheduled-rest";

export interface MotionFrameTrace {
  index: number;
  timeSec: number;
  baseTargetSpeed: number;
  postRestTargetSpeed: number;
  renderedSpeed: number;
  direction: Direction;
  stimulationLoad?: number;
  restReason: MotionRestReason;
}

export interface GenerateMotionInput {
  frames: readonly AudioFrame[];
  blocks: readonly Block[];
  definitions?: readonly BlockDefinition[];
  settings: GeneratorSettings;
  durationSec?: number;
}

export interface GenerateMotionResult {
  events: MotionEvent[];
  validation: CsvValidationResult;
  stats: MotionStats;
  frameTrace: MotionFrameTrace[];
}

const EPSILON = 1e-6;

function clampSpeed(value: number): number {
  return Math.max(1, Math.min(100, Math.round(value)));
}

function fallbackDefinition(block: Block, definitions: readonly BlockDefinition[]): BlockDefinition {
  const byId = block.definitionId
    ? definitions.find((definition) => definition.id === block.definitionId)
    : undefined;
  if (byId) return byId;
  return definitions.find((definition) => definition.id === STOP_DEFINITION_ID)
    ?? cloneBuiltInDefinitions()[0];
}

function nominalRestPositions(
  placementDurationSec: number,
  restFrequency: number,
  restDurationSec: number,
  restJitterEnabled: boolean,
  seed: number,
): number[] {
  if (restFrequency <= 0 || placementDurationSec <= restDurationSec) return [];
  const count = deriveScheduledRestCount(
    placementDurationSec,
    restFrequency,
    restDurationSec,
  );
  if (placementDurationSec < 6 || count <= 0) return [];
  const rng = createSeededRandom(seed);
  return Array.from({ length: count }, (_, index) => {
    const nominal = placementDurationSec * (index + 1) / (count + 1);
    const jitter = restJitterEnabled
      ? rng.range(-0.2, 0.2) * placementDurationSec
      : 0;
    return Math.max(
      restDurationSec / 2,
      Math.min(placementDurationSec - restDurationSec / 2, nominal + jitter),
    );
  }).sort((a, b) => a - b);
}

function ensureDirectionHold(events: Direction[], speeds: readonly number[]): void {
  let activeDirection: Direction | null = null;
  let activeStart = 0;
  for (let i = 0; i < events.length; i += 1) {
    if (speeds[i] === 0) {
      activeDirection = null;
      continue;
    }
    if (activeDirection === null) {
      activeDirection = events[i];
      activeStart = i;
      continue;
    }
    if (events[i] !== activeDirection) {
      if (i - activeStart < 10) {
        events[i] = activeDirection;
      } else {
        activeDirection = events[i];
        activeStart = i;
      }
    }
  }
}

export function generateMotion(input: GenerateMotionInput): GenerateMotionResult {
  const { frames, blocks, settings } = input;
  const definitions = input.definitions?.length
    ? [...input.definitions]
    : cloneBuiltInDefinitions();
  const durationSec = input.durationSec ??
    (frames.length > 0 ? frames.length * 0.1 : 0);
  const duration100ms = Math.max(0, Math.round(durationSec * 10));

  if (frames.length === 0 || duration100ms <= 0) {
    const events = normalizeMotionEvents([], duration100ms);
    const validation = validateMotionEvents(events, { durationSec, minDirectionHoldSec: 1 });
    return {
      events,
      validation,
      stats: calculateMotionStats(events, blocks, durationSec),
      frameTrace: [],
    };
  }

  const rng = createSeededRandom(settings.motionSeed);
  const speeds = new Array<number>(duration100ms).fill(0);
  const directions = new Array<Direction>(duration100ms).fill(0);
  const restReasons = new Array<MotionRestReason>(duration100ms).fill("none");

  for (let blockIndex = 0; blockIndex < blocks.length; blockIndex += 1) {
    const block = blocks[blockIndex];
    const definition = fallbackDefinition(block, definitions);
    const startFrame = Math.max(0, Math.round(block.startSec * 10));
    const endFrame = Math.min(duration100ms, Math.round(block.endSec * 10));
    if (endFrame <= startFrame) continue;

    const restPositions = nominalRestPositions(
      block.endSec - block.startSec,
      definition.restFrequency,
      definition.restDurationSec,
      definition.restJitterEnabled,
      (settings.motionSeed ^ ((blockIndex + 1) * 0x9e3779b1)) >>> 0,
    );
    let activeElapsedSec = 0;
    let restRemainingSec = 0;
    let patternPhaseSec = 0;
    let direction: Direction =
      definition.direction === "left" ? 1 : 0;
    let nextPatternChangeSec = 3;
    let stopCycleRemainingSec = 0;
    let accelerationElapsedSec = 0;
    let constantSpeed = clampSpeed(definition.speed);

    const pattern: BlockPattern = definition.pattern;
    if (pattern === "reversal" || pattern === "stop_rotation") {
      direction = 0;
      const nominal = pattern === "stop_rotation" &&
        definition.reversalFrequency === 0
        ? 10
        : reversalIntervalSec(definition.reversalFrequency);
      nextPatternChangeSec = nominal > 0 && definition.reversalJitterEnabled
        ? Math.max(0.75, nominal * rng.range(0.8, 1.2))
        : nominal;
    }
    if (pattern === "acceleration" || pattern === "constant") {
      const nominal = reversalIntervalSec(definition.reversalFrequency);
      nextPatternChangeSec = nominal > 0 && definition.reversalJitterEnabled
        ? Math.max(0.75, nominal * rng.range(0.8, 1.2))
        : nominal;
      direction = definition.direction === "left" ? 1 : 0;
    }
    if (pattern === "stop_rotation") {
      stopCycleRemainingSec = 0.5;
    } else if (pattern === "acceleration") {
      direction = definition.direction === "left" ? 1 : 0;
    } else if (pattern === "constant") {
      direction = definition.direction === "left" ? 1 : 0;
    }

    for (let frameIndex = startFrame; frameIndex < endFrame; frameIndex += 1) {
      const frame = frames[Math.min(frames.length - 1, frameIndex)];
      if (!frame) continue;
      const stopsInSilence =
        definition.id === STOP_DEFINITION_ID ||
        definition.speed === 0;

      if (stopsInSilence) {
        speeds[frameIndex] = 0;
        restReasons[frameIndex] = "stop-block";
        continue;
      }

      const silenceStops =
        !frame.voiceActive && !definition.silenceMoves;
      if (silenceStops) {
        speeds[frameIndex] = 0;
        restReasons[frameIndex] = "silence";
        continue;
      }

      activeElapsedSec += 0.1;
      patternPhaseSec += 0.1;

      if (restRemainingSec > EPSILON) {
        restRemainingSec -= 0.1;
        speeds[frameIndex] = 0;
        restReasons[frameIndex] = "scheduled-rest";
        continue;
      }

      let reachedRest = false;
      for (const position of restPositions) {
        if (
          activeElapsedSec >= position - EPSILON &&
          activeElapsedSec <= position + Math.max(0.05, definition.restDurationSec) &&
          restRemainingSec <= EPSILON
        ) {
          restRemainingSec = Math.max(0.1, definition.restDurationSec);
          reachedRest = true;
          break;
        }
      }
      if (reachedRest) {
        restRemainingSec -= 0.1;
        speeds[frameIndex] = 0;
        restReasons[frameIndex] = "scheduled-rest";
        continue;
      }

      let speed = constantSpeed;
      if (pattern === "reversal") {
        if (definition.reversalFrequency > 0 &&
            patternPhaseSec + EPSILON >= nextPatternChangeSec) {
          patternPhaseSec = 0;
          direction = direction === 0 ? 1 : 0;
          const nominal = reversalIntervalSec(definition.reversalFrequency);
          nextPatternChangeSec = nominal > 0 && definition.reversalJitterEnabled
            ? Math.max(0.75, nominal * rng.range(0.8, 1.2))
            : nominal;
        }
        speed = clampSpeed(definition.speed);
      } else if (pattern === "stop_rotation") {
        if (stopCycleRemainingSec > EPSILON) {
          stopCycleRemainingSec -= 0.1;
          speed = 0;
          restReasons[frameIndex] = "scheduled-rest";
        } else {
          speed = clampSpeed(definition.speed);
          if (definition.reversalFrequency === 0 &&
              patternPhaseSec + EPSILON >= 10) {
            patternPhaseSec = 0;
            direction = direction === 0 ? 1 : 0;
            stopCycleRemainingSec = 0.5;
          } else if (definition.reversalFrequency > 0 &&
              patternPhaseSec + EPSILON >= nextPatternChangeSec) {
            patternPhaseSec = 0;
            direction = direction === 0 ? 1 : 0;
            stopCycleRemainingSec = 0.5;
          }
        }
        if (speed === 0 && restReasons[frameIndex] !== "scheduled-rest") {
          restReasons[frameIndex] = "scheduled-rest";
        }
      } else if (pattern === "acceleration") {
        accelerationElapsedSec += 0.1;
        const interval = Math.max(0.1, definition.accelerationIntervalSec);
        const cyclePosition = accelerationElapsedSec % interval;
        const low = clampSpeed(definition.lowSpeed);
        const high = clampSpeed(definition.highSpeed);
        if (definition.smoothAcceleration) {
          const progress = Math.min(1, cyclePosition / interval);
          const ascending = Math.floor(accelerationElapsedSec / interval) % 2 === 0;
          speed = ascending
            ? Math.round(low + (high - low) * progress)
            : Math.round(high - (high - low) * progress);
        } else {
          const ascending = Math.floor(accelerationElapsedSec / interval) % 2 === 0;
          speed = ascending ? low : high;
        }
        if (definition.reversalFrequency > 0 &&
            patternPhaseSec + EPSILON >= nextPatternChangeSec) {
          patternPhaseSec = 0;
          direction = direction === 0 ? 1 : 0;
          const nominal = reversalIntervalSec(definition.reversalFrequency);
          nextPatternChangeSec = nominal > 0 && definition.reversalJitterEnabled
            ? Math.max(0.75, nominal * rng.range(0.8, 1.2))
            : nominal;
        }
      } else if (pattern === "constant") {
        speed = clampSpeed(definition.speed);
        if (definition.reversalFrequency > 0 &&
            patternPhaseSec + EPSILON >= nextPatternChangeSec) {
          patternPhaseSec = 0;
          direction = direction === 0 ? 1 : 0;
          const nominal = reversalIntervalSec(definition.reversalFrequency);
          nextPatternChangeSec = nominal > 0 && definition.reversalJitterEnabled
            ? Math.max(0.75, nominal * rng.range(0.8, 1.2))
            : nominal;
        }
      }

      speeds[frameIndex] = speed;
      directions[frameIndex] = speed > 0 ? direction : directions[frameIndex];
    }
  }

  for (let i = 0; i < duration100ms; i += 1) {
    directions[i] = speeds[i] === 0 ? directions[i] : directions[i];
  }
  ensureDirectionHold(directions, speeds);

  const frameTrace: MotionFrameTrace[] = frames
    .slice(0, duration100ms)
    .map((frame, index) => ({
      index: frame.index,
      timeSec: frame.timeSec,
      baseTargetSpeed: speeds[index],
      postRestTargetSpeed: speeds[index],
      renderedSpeed: speeds[index],
      direction: directions[index],
      stimulationLoad: 0,
      restReason: restReasons[index],
    }));

  const rawEvents: MotionEvent[] = [];
  for (let i = 0; i < duration100ms; i += 1) {
    rawEvents.push({ time100ms: i, direction: directions[i], speed: speeds[i] });
  }
  const events = normalizeMotionEvents(rawEvents, duration100ms);
  const validation = validateMotionEvents(events, {
    durationSec,
    minDirectionHoldSec: 1,
  });
  const stats = calculateMotionStats(events, blocks, durationSec);
  return { events, validation, stats, frameTrace };
}
