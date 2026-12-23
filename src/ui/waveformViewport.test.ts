import { describe, expect, it } from "vitest";
import {
  centerViewportOnTime,
  clampViewport,
  followViewport,
  getReferenceCurveVisibility,
  moveViewportByOverviewDelta,
  OVERVIEW_THRESHOLD_SEC,
  panViewportByWheel,
  shouldShowOverview,
  zoomViewport,
} from "./waveformViewport";

describe("waveform viewport", () => {
  it("clamps ranges to track bounds while preserving their duration", () => {
    expect(clampViewport({ startSec: 90, endSec: 120 }, 100)).toEqual({
      startSec: 70,
      endSec: 100,
    });
    expect(clampViewport({ startSec: -20, endSec: 10 }, 100)).toEqual({
      startSec: 0,
      endSec: 30,
    });
  });

  it("zooms around the pointer time and clamps at the minimum duration", () => {
    const zoomed = zoomViewport(
      { startSec: 100, endSec: 200 },
      1000,
      true,
      0.25,
    );
    expect(zoomed.startSec + (zoomed.endSec - zoomed.startSec) * 0.25)
      .toBeCloseTo(125);
    expect(zoomViewport({ startSec: 0, endSec: 10 }, 1000, true, 0.5))
        .toEqual({ startSec: 0, endSec: 10 });
  });

  it("centers overview clicks and maps frame drags to track time", () => {
    const viewport = { startSec: 200, endSec: 400 };
    expect(centerViewportOnTime(viewport, 1000, 500)).toEqual({
      startSec: 400,
      endSec: 600,
    });
    expect(moveViewportByOverviewDelta(viewport, 1000, 0.1)).toEqual({
      startSec: 300,
      endSec: 500,
    });
  });

  it("pans by a viewport-relative amount and clamps wheel panning at the track edge", () => {
    expect(panViewportByWheel({ startSec: 100, endSec: 200 }, 1000, 100))
      .toEqual({ startSec: 120, endSec: 220 });
    expect(panViewportByWheel({ startSec: 900, endSec: 1000 }, 1000, 100))
      .toEqual({ startSec: 900, endSec: 1000 });
    expect(panViewportByWheel({ startSec: 100, endSec: 200 }, 1000, -100))
      .toEqual({ startSec: 80, endSec: 180 });
  });

  it("shows the overview only for tracks longer than ten minutes", () => {
    expect(shouldShowOverview(OVERVIEW_THRESHOLD_SEC)).toBe(false);
    expect(shouldShowOverview(OVERVIEW_THRESHOLD_SEC + 0.1)).toBe(true);
  });

  it("follows a playhead outside the viewport while leaving an inside playhead alone", () => {
    expect(followViewport({ startSec: 100, endSec: 200 }, 1000, 210)).toEqual({
      startSec: 130,
      endSec: 230,
    });
    expect(followViewport({ startSec: 100, endSec: 200 }, 1000, 150)).toEqual({
      startSec: 100,
      endSec: 200,
    });
  });

  it("emphasizes the reference before conversion and both curves afterward", () => {
    expect(getReferenceCurveVisibility(true, false)).toEqual({
      generated: false,
      referenceDashed: false,
    });
    expect(getReferenceCurveVisibility(true, true)).toEqual({
      generated: true,
      referenceDashed: true,
    });
    expect(getReferenceCurveVisibility(false, false)).toEqual({
      generated: true,
      referenceDashed: false,
    });
  });
});
