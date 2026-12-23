import { describe, expect, it } from "vitest";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import type { MotionFrameTrace } from "./renderMotion";
import { decideWaveformPointerAction, lookupMotionState } from "./playback";

describe("playback helpers", () => {
  it("looks up motion and produces a signed center-origin speed", () => {
    const trace: MotionFrameTrace[] = [
      {
        index: 0,
        timeSec: 0,
        baseTargetSpeed: 40,
        postRestTargetSpeed: 40,
        renderedSpeed: 40,
        direction: 0,
        stimulationLoad: 1,
        restReason: "none",
      },
      {
        index: 10,
        timeSec: 1,
        baseTargetSpeed: 50,
        postRestTargetSpeed: 0,
        renderedSpeed: 0,
        direction: 1,
        stimulationLoad: 50,
        restReason: "stimulation-load",
      },
    ];
    const blocks = createDefaultBlocks(100);

    expect(lookupMotionState(trace, blocks, 0.5)).toMatchObject({
      speed: 40,
      direction: 0,
      signedSpeed: 40,
      isStopped: false,
    });
    expect(lookupMotionState(trace, blocks, 1.5)).toMatchObject({
      speed: 0,
      signedSpeed: 0,
      isStopped: true,
      restReason: "stimulation-load",
    });
  });

  it("distinguishes waveform click from drag selection", () => {
    expect(decideWaveformPointerAction(2)).toBe("seek");
    expect(decideWaveformPointerAction(5.9)).toBe("seek");
    expect(decideWaveformPointerAction(6)).toBe("select");
  });
});
