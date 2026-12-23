import { Block, DEFAULT_BLOCK_RATIOS } from "./types";

const TIME_PRECISION = 1000;

export function roundSec(value: number): number {
  return Math.round(value * TIME_PRECISION) / TIME_PRECISION;
}

/**
 * Generates the default 30% tease / 30% normal / 40% finish block layout.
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

  const teaseEnd = roundSec(duration * DEFAULT_BLOCK_RATIOS.tease);
  const normalEnd = roundSec(
    duration * (DEFAULT_BLOCK_RATIOS.tease + DEFAULT_BLOCK_RATIOS.normal),
  );

  if (teaseEnd > 0 && normalEnd > teaseEnd && duration > normalEnd) {
    return [
      {
        id: "block-1",
        type: "tease",
        startSec: 0,
        endSec: teaseEnd,
        source: "default",
        confidence: null,
        note: "",
      },
      {
        id: "block-2",
        type: "normal",
        startSec: teaseEnd,
        endSec: normalEnd,
        source: "default",
        confidence: null,
        note: "",
      },
      {
        id: "block-3",
        type: "finish",
        startSec: normalEnd,
        endSec: duration,
        source: "default",
        confidence: null,
        note: "",
      },
    ];
  }

  // Fallback for ultra-short durations (< 3 ms) that cannot split into 3 non-empty blocks.
  return [
    {
      id: "block-1",
      type: "tease",
      startSec: 0,
      endSec: duration,
      source: "default",
      confidence: null,
      note: "",
    },
  ];
}
