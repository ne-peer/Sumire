import { roundSec } from "./defaultBlocks";
import { Block, BlockType } from "./types";
import {
  CLIMAX_DEFINITION_ID,
  FINISH_DEFINITION_ID,
  NORMAL_DEFINITION_ID,
  STOP_DEFINITION_ID,
  TEASE_DEFINITION_ID,
} from "./definitions";

function builtInDefinitionId(type: BlockType): string {
  if (type === "stop") return STOP_DEFINITION_ID;
  if (type === "tease") return TEASE_DEFINITION_ID;
  if (type === "normal") return NORMAL_DEFINITION_ID;
  if (type === "climax") return CLIMAX_DEFINITION_ID;
  return FINISH_DEFINITION_ID;
}

export const DEFAULT_MIN_BLOCK_DURATION_SEC = 0.1;
const EPSILON = 1e-6;

function nextBlockId(blocks: readonly Block[]): string {
  const used = new Set(blocks.map((b) => b.id));
  let counter = blocks.length + 1;
  while (used.has(`block-${counter}`)) {
    counter += 1;
  }
  return `block-${counter}`;
}

/**
 * Validates that blocks form a contiguous, non-overlapping partition of [0, durationSec].
 * Returns an array of error messages (empty when valid).
 */
export function validateBlocks(
  blocks: readonly Block[],
  durationSec: number,
): string[] {
  const errors: string[] = [];

  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    if (blocks.length > 0) {
      errors.push("Blocks must be empty when durationSec <= 0.");
    }
    return errors;
  }

  if (blocks.length === 0) {
    errors.push("Blocks must not be empty when durationSec > 0.");
    return errors;
  }

  const expectedEnd = roundSec(durationSec);
  const seenIds = new Set<string>();

  if (Math.abs(blocks[0].startSec - 0) > EPSILON) {
    errors.push(`First block must start at 0, got ${blocks[0].startSec}.`);
  }

  if (Math.abs(blocks[blocks.length - 1].endSec - expectedEnd) > EPSILON) {
    errors.push(
      `Last block must end at ${expectedEnd}, got ${blocks[blocks.length - 1].endSec}.`,
    );
  }

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (!block.id) {
      errors.push(`Block at index ${i} is missing an id.`);
    } else if (seenIds.has(block.id)) {
      errors.push(`Duplicate block id "${block.id}".`);
    } else {
      seenIds.add(block.id);
    }

    if (!Number.isFinite(block.startSec) || !Number.isFinite(block.endSec)) {
      errors.push(`Block "${block.id}" has non-finite boundaries.`);
      continue;
    }

    if (block.endSec <= block.startSec + EPSILON) {
      errors.push(
        `Block "${block.id}" must have positive duration (${block.startSec}..${block.endSec}).`,
      );
    }

    if (i > 0) {
      const prev = blocks[i - 1];
      if (Math.abs(block.startSec - prev.endSec) > EPSILON) {
        errors.push(
          `Gap or overlap between "${prev.id}" (end ${prev.endSec}) and "${block.id}" (start ${block.startSec}).`,
        );
      }
    }
  }

  return errors;
}

/**
 * Splits a block at `splitSec`. Returns `blocks` unchanged if the split point
 * is outside the block or too close to either edge.
 */
export function splitBlock(
  blocks: readonly Block[],
  blockId: string,
  splitSec: number,
  minDurationSec = DEFAULT_MIN_BLOCK_DURATION_SEC,
): Block[] {
  if (!Number.isFinite(splitSec) || minDurationSec <= 0) {
    return [...blocks];
  }

  const index = blocks.findIndex((b) => b.id === blockId);
  if (index === -1) {
    return [...blocks];
  }

  const target = blocks[index];
  const at = roundSec(splitSec);

  if (
    at - target.startSec < minDurationSec - EPSILON ||
    target.endSec - at < minDurationSec - EPSILON
  ) {
    return [...blocks];
  }

  const rightId = nextBlockId(blocks);
  const left: Block = {
    ...target,
    endSec: at,
    source: "manual",
    confidence: null,
  };
  const right: Block = {
    ...target,
    id: rightId,
    startSec: at,
    source: "manual",
    confidence: null,
  };

  return [...blocks.slice(0, index), left, right, ...blocks.slice(index + 1)];
}

/**
 * Moves the shared boundary between `blocks[boundaryIndex]` and `blocks[boundaryIndex + 1]`.
 * Clamps to preserve positive minimum duration on both sides.
 */
export function resizeBlockBoundary(
  blocks: readonly Block[],
  boundaryIndex: number,
  newTimeSec: number,
  minDurationSec = DEFAULT_MIN_BLOCK_DURATION_SEC,
): Block[] {
  if (
    !Number.isFinite(newTimeSec) ||
    boundaryIndex < 0 ||
    boundaryIndex >= blocks.length - 1
  ) {
    return [...blocks];
  }

  const left = blocks[boundaryIndex];
  const right = blocks[boundaryIndex + 1];

  const leftSpan = left.endSec - left.startSec;
  const rightSpan = right.endSec - right.startSec;
  const minLeft = Math.min(minDurationSec, leftSpan);
  const minRight = Math.min(minDurationSec, rightSpan);

  const minBound = roundSec(left.startSec + minLeft);
  const maxBound = roundSec(right.endSec - minRight);
  const clamped = roundSec(
    Math.max(minBound, Math.min(maxBound, newTimeSec)),
  );

  if (Math.abs(clamped - left.endSec) <= EPSILON) {
    return [...blocks];
  }

  const nextLeft: Block = {
    ...left,
    endSec: clamped,
    source: "manual",
    confidence: null,
  };
  const nextRight: Block = {
    ...right,
    startSec: clamped,
    source: "manual",
    confidence: null,
  };

  return [
    ...blocks.slice(0, boundaryIndex),
    nextLeft,
    nextRight,
    ...blocks.slice(boundaryIndex + 2),
  ];
}

/**
 * Changes the type of a block and marks it as manually edited.
 */
export function changeBlockType(
  blocks: readonly Block[],
  blockId: string,
  newType: BlockType,
): Block[] {
  let changed = false;
  const next = blocks.map((block) => {
    if (block.id !== blockId || block.type === newType) {
      return block;
    }
    changed = true;
    return {
      ...block,
      type: newType,
      definitionId: builtInDefinitionId(newType),
      source: "manual" as const,
      confidence: null,
    };
  });

  return changed ? next : [...blocks];
}

/**
 * Merges `blocks[firstIndex]` with `blocks[firstIndex + 1]`, keeping the first block's type.
 */
export function mergeAdjacentBlocks(
  blocks: readonly Block[],
  firstIndex: number,
): Block[] {
  if (firstIndex < 0 || firstIndex >= blocks.length - 1) {
    return [...blocks];
  }

  const first = blocks[firstIndex];
  const second = blocks[firstIndex + 1];
  const mergedNote = [first.note, second.note]
    .filter((n) => n.trim().length > 0)
    .filter((n, idx, arr) => arr.indexOf(n) === idx)
    .join(" / ");

  const merged: Block = {
    ...first,
    endSec: second.endSec,
    source: "manual",
    confidence: null,
    note: mergedNote,
  };

  return [
    ...blocks.slice(0, firstIndex),
    merged,
    ...blocks.slice(firstIndex + 2),
  ];
}

/**
 * Deletes a block and closes the gap by expanding an adjacent block.
 * Cannot delete the only remaining block.
 */
export function deleteBlock(
  blocks: readonly Block[],
  blockId: string,
): Block[] {
  if (blocks.length <= 1) {
    return [...blocks];
  }

  const index = blocks.findIndex((b) => b.id === blockId);
  if (index === -1) {
    return [...blocks];
  }

  const target = blocks[index];
  if (index === 0) {
    const next: Block = {
      ...blocks[1],
      startSec: target.startSec,
      source: "manual",
      confidence: null,
    };
    return [next, ...blocks.slice(2)];
  }

  const prev: Block = {
    ...blocks[index - 1],
    endSec: target.endSec,
    source: "manual",
    confidence: null,
  };
  return [...blocks.slice(0, index - 1), prev, ...blocks.slice(index + 1)];
}

/**
 * Converts a time range [rangeStartSec, rangeEndSec] into a `stop` block,
 * splitting or trimming overlapping blocks and merging adjacent `stop` blocks.
 */
export function convertRangeToStop(
  blocks: readonly Block[],
  rangeStartSec: number,
  rangeEndSec: number,
): Block[] {
  if (
    blocks.length === 0 ||
    !Number.isFinite(rangeStartSec) ||
    !Number.isFinite(rangeEndSec)
  ) {
    return [...blocks];
  }

  const trackStart = blocks[0].startSec;
  const trackEnd = blocks[blocks.length - 1].endSec;

  const start = roundSec(
    Math.max(trackStart, Math.min(rangeStartSec, rangeEndSec)),
  );
  const end = roundSec(
    Math.min(trackEnd, Math.max(rangeStartSec, rangeEndSec)),
  );

  if (end - start <= EPSILON) {
    return [...blocks];
  }

  const result: Block[] = [];
  let stopInserted = false;

  const insertStopBlock = () => {
    if (stopInserted) {
      return;
    }
    stopInserted = true;
    result.push({
      id: nextBlockId([...blocks, ...result]),
      type: "stop",
      definitionId: STOP_DEFINITION_ID,
      startSec: start,
      endSec: end,
      source: "manual",
      confidence: null,
      note: "",
    });
  };

  for (const block of blocks) {
    // Completely before the stop range
    if (block.endSec <= start + EPSILON) {
      result.push(block);
      continue;
    }

    // Completely after the stop range
    if (block.startSec >= end - EPSILON) {
      insertStopBlock();
      result.push(block);
      continue;
    }

    // Overlaps [start, end]: emit left remainder if any
    const hasLeftRemainder = block.startSec < start - EPSILON;
    if (hasLeftRemainder) {
      result.push({
        ...block,
        endSec: start,
        source: "manual",
        confidence: null,
      });
    }

    insertStopBlock();

    // Emit right remainder if any
    if (block.endSec > end + EPSILON) {
      result.push({
        ...block,
        id: hasLeftRemainder
          ? nextBlockId([...blocks, ...result])
          : block.id,
        startSec: end,
        source: "manual",
        confidence: null,
      });
    }
  }

  insertStopBlock();

  // Merge adjacent stop blocks so consecutive stop ranges stay clean
  const merged: Block[] = [];
  for (const block of result) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === "stop" && block.type === "stop") {
      merged[merged.length - 1] = {
        ...prev,
        endSec: block.endSec,
        source: "manual",
        confidence: null,
      };
    } else {
      merged.push(block);
    }
  }

  return merged;
}
