export interface ViewportRange {
  startSec: number;
  endSec: number;
}

export const OVERVIEW_THRESHOLD_SEC = 10 * 60;
export const MIN_VIEWPORT_SEC = 10;
const ZOOM_FACTOR = 1.25;

export function shouldShowOverview(durationSec: number): boolean {
  return durationSec > OVERVIEW_THRESHOLD_SEC;
}

export function clampViewport(
  range: ViewportRange,
  durationSec: number,
): ViewportRange {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { startSec: 0, endSec: 0 };
  }

  const requestedDuration = range.endSec - range.startSec;
  const viewportDuration = Math.min(
    durationSec,
    Math.max(Math.min(MIN_VIEWPORT_SEC, durationSec), requestedDuration),
  );
  const startSec = Math.max(
    0,
    Math.min(durationSec - viewportDuration, range.startSec),
  );
  return { startSec, endSec: startSec + viewportDuration };
}

export function zoomViewport(
  range: ViewportRange,
  durationSec: number,
  zoomIn: boolean,
  anchorRatio: number,
): ViewportRange {
  const current = clampViewport(range, durationSec);
  const currentDuration = current.endSec - current.startSec;
  const ratio = Math.max(0, Math.min(1, anchorRatio));
  const anchorSec = current.startSec + currentDuration * ratio;
  const nextDuration = Math.max(
    Math.min(MIN_VIEWPORT_SEC, durationSec),
    currentDuration * (zoomIn ? 1 / ZOOM_FACTOR : ZOOM_FACTOR),
  );
  return clampViewport(
    {
      startSec: anchorSec - nextDuration * ratio,
      endSec: anchorSec + nextDuration * (1 - ratio),
    },
    durationSec,
  );
}

export function centerViewportOnTime(
  range: ViewportRange,
  durationSec: number,
  timeSec: number,
): ViewportRange {
  const current = clampViewport(range, durationSec);
  const viewportDuration = current.endSec - current.startSec;
  return clampViewport(
    {
      startSec: timeSec - viewportDuration / 2,
      endSec: timeSec + viewportDuration / 2,
    },
    durationSec,
  );
}

export function moveViewportByOverviewDelta(
  range: ViewportRange,
  durationSec: number,
  deltaRatio: number,
): ViewportRange {
  const current = clampViewport(range, durationSec);
  const deltaSec = deltaRatio * durationSec;
  return clampViewport(
    {
      startSec: current.startSec + deltaSec,
      endSec: current.endSec + deltaSec,
    },
    durationSec,
  );
}

export function panViewportByWheel(
  range: ViewportRange,
  durationSec: number,
  delta: number,
): ViewportRange {
  const current = clampViewport(range, durationSec);
  const shiftSec = (current.endSec - current.startSec) * (delta / 500);
  return clampViewport(
    {
      startSec: current.startSec + shiftSec,
      endSec: current.endSec + shiftSec,
    },
    durationSec,
  );
}

export function followViewport(
  range: ViewportRange,
  durationSec: number,
  playheadTime: number,
): ViewportRange {
  const current = clampViewport(range, durationSec);
  const span = current.endSec - current.startSec;
  if (playheadTime < current.startSec) {
    return clampViewport(
      { startSec: playheadTime - span * 0.2, endSec: playheadTime + span * 0.8 },
      durationSec,
    );
  }
  if (playheadTime > current.endSec) {
    return clampViewport(
      { startSec: playheadTime - span * 0.8, endSec: playheadTime + span * 0.2 },
      durationSec,
    );
  }
  return current;
}

export function getReferenceCurveVisibility(
  hasReference: boolean,
  referenceConverted: boolean,
): { generated: boolean; referenceDashed: boolean } {
  return {
    generated: !hasReference || referenceConverted,
    referenceDashed: hasReference && referenceConverted,
  };
}
