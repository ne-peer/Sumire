import { Block } from "./types";
import {
  CLIMAX_DEFINITION_ID,
  FINISH_DEFINITION_ID,
  NORMAL_DEFINITION_ID,
  STOP_DEFINITION_ID,
  TEASE_DEFINITION_ID,
} from "./definitions";

const TIME_PRECISION = 1000;

export function roundSec(value: number): number {
  return Math.round(value * TIME_PRECISION) / TIME_PRECISION;
}

/**
 * Generates the Stage 16 initial layout:
 * stop 20%, tease 20%, normal 20%, climax 20%, finish 10%, stop 10%.
 * Returns an empty array when duration is non-positive or non-finite.
 */
export function createDefaultBlocks(durationSec: number): Block[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return [];
  }

  const duration = roundSec(durationSec);
  if (duration <= 0) {
    return [];
  }

  const ratios = [0.2, 0.2, 0.2, 0.2, 0.1, 0.1] as const;
  const types = ["stop", "tease", "normal", "climax", "finish", "stop"] as const;
  const definitionIds = [
    STOP_DEFINITION_ID,
    TEASE_DEFINITION_ID,
    NORMAL_DEFINITION_ID,
    CLIMAX_DEFINITION_ID,
    FINISH_DEFINITION_ID,
    STOP_DEFINITION_ID,
  ] as const;
  const boundaries = ratios.map((_, index) =>
    roundSec(duration * ratios.slice(0, index + 1).reduce((sum, ratio) => sum + ratio, 0)),
  );
  boundaries[boundaries.length - 1] = duration;

  if (boundaries.every((boundary, index) => index === 0 ? boundary > 0 : boundary > boundaries[index - 1])) {
    const result: Block[] = [];
    let start = 0;
    for (let i = 0; i < types.length; i += 1) {
      const end = i === types.length - 1 ? duration : boundaries[i];
      if (end > start) {
        result.push({
          id: `block-${i + 1}`,
          type: types[i],
          definitionId: definitionIds[i],
          startSec: start,
          endSec: end,
          source: "default",
          confidence: null,
          note: "",
        });
      }
      start = end;
    }
    return result;
  }

  // Ultra-short fallback: use one stop placement.
  return [
    {
      id: "block-1",
      type: "stop",
      definitionId: STOP_DEFINITION_ID,
      startSec: 0,
      endSec: duration,
      source: "default",
      confidence: null,
      note: "",
    },
  ];
}
