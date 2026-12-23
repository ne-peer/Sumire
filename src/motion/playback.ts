import type { Block } from "../blocks/types";
import type { MotionFrameTrace } from "./renderMotion";

export interface CurrentMotionState {
  speed: number;
  direction: 0 | 1;
  signedSpeed: number;
  block: Block | null;
  restReason: "none" | "stop-block" | "silence" | "stimulation-load";
  isStopped: boolean;
}

export function lookupMotionState(
  frameTrace: readonly MotionFrameTrace[],
  blocks: readonly Block[],
  timeSec: number,
): CurrentMotionState {
  let frame = frameTrace[0];
  for (const candidate of frameTrace) {
    if (candidate.timeSec > timeSec) break;
    frame = candidate;
  }

  if (!frame) {
    return {
      speed: 0,
      direction: 0,
      signedSpeed: 0,
      block: null,
      restReason: "stop-block",
      isStopped: true,
    };
  }

  let block: Block | null = null;
  for (const candidate of blocks) {
    if (timeSec >= candidate.startSec && timeSec < candidate.endSec) {
      block = candidate;
      break;
    }
  }

  const speed = frame.renderedSpeed;
  return {
    speed,
    direction: frame.direction,
    signedSpeed: speed === 0 ? 0 : frame.direction === 0 ? speed : -speed,
    block,
    restReason: frame.restReason,
    isStopped: speed === 0,
  };
}

export function decideWaveformPointerAction(
  movementPx: number,
  thresholdPx = 6,
): "seek" | "select" {
  return Math.abs(movementPx) < thresholdPx ? "seek" : "select";
}
