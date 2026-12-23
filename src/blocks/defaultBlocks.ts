import { Block, DEFAULT_BLOCK_RATIOS } from "./types";

const TIME_PRECISION = 1000;

export function roundSec(value: number): number {
  return Math.round(value * TIME_PRECISION) / TIME_PRECISION;
}

/**
 * Generates the default 30% stop / 30% normal / 40% finish block layout.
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

  const stopEnd = roundSec(duration * DEFAULT_BLOCK_RATIOS.stop);
  const normalEnd = roundSec(
    duration * (DEFAULT_BLOCK_RATIOS.stop + DEFAULT_BLOCK_RATIOS.normal),
  );

  if (stopEnd > 0 && normalEnd > stopEnd && duration > normalEnd) {
    return [
      {
        id: "block-1",
        type: "stop",
        startSec: 0,
        endSec: stopEnd,
        source: "default",
        confidence: null,
        note: "",
      },
      {
        id: "block-2",
        type: "normal",
        startSec: stopEnd,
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
      type: "stop",
      startSec: 0,
      endSec: duration,
      source: "default",
      confidence: null,
      note: "",
    },
  ];
}
