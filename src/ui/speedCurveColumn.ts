export type SpeedCurveDirectionClass =
  | "left"
  | "right"
  | "mixed"
  | "stopped";

export interface PixelColumnSample {
  speed: number;
  direction: 0 | 1;
}

export function classifySpeedCurveColumn(
  samples: readonly PixelColumnSample[],
): SpeedCurveDirectionClass {
  let hasLeft = false;
  let hasRight = false;
  for (const sample of samples) {
    if (sample.speed <= 0) {
      continue;
    } else if (sample.direction === 1) {
      hasLeft = true;
    } else {
      hasRight = true;
    }
  }

  if (!hasLeft && !hasRight) return "stopped";
  if (hasLeft && hasRight) return "mixed";
  if (hasLeft) return "left";
  return "right";
}

export interface SpeedCurveRun {
  className: SpeedCurveDirectionClass;
  startColumn: number;
  endColumn: number;
}

export interface SpeedCurveTraceSample {
  timeSec: number;
  renderedSpeed: number;
  direction: 0 | 1;
}

export interface SpeedCurveColumnCoverage {
  hasData: boolean;
  minSpeed: number;
  maxSpeed: number;
  leftActive: boolean;
  rightActive: boolean;
}

/**
 * Holds the preceding trace sample across each pixel column.
 * This keeps high/intermediate zoom continuous even when the trace is sparse.
 */
export function aggregateHeldSpeedCurveColumns(
  trace: readonly SpeedCurveTraceSample[],
  width: number,
  viewportStartSec: number,
  viewportEndSec: number,
): SpeedCurveColumnCoverage[] {
  if (width <= 0 || viewportEndSec <= viewportStartSec) {
    return [];
  }

  const columns = Array.from({ length: width }, () => ({
    hasData: false,
    minSpeed: 0,
    maxSpeed: 0,
    leftActive: false,
    rightActive: false,
  }));
  if (trace.length === 0) return columns;

  let firstCoveredSample: SpeedCurveColumnCoverage | null = null;
  for (const sample of trace) {
    if (sample.timeSec < viewportStartSec || sample.timeSec > viewportEndSec) continue;
    const column = Math.max(
      0,
      Math.min(width - 1, Math.floor(
        ((sample.timeSec - viewportStartSec) /
          (viewportEndSec - viewportStartSec)) * width,
      )),
    );
    const target = columns[column];
    if (!target.hasData) {
      target.hasData = true;
      target.minSpeed = sample.renderedSpeed;
      target.maxSpeed = sample.renderedSpeed;
    } else {
      target.minSpeed = Math.min(target.minSpeed, sample.renderedSpeed);
      target.maxSpeed = Math.max(target.maxSpeed, sample.renderedSpeed);
    }
    if (sample.renderedSpeed > 0 && sample.direction === 1) target.leftActive = true;
    if (sample.renderedSpeed > 0 && sample.direction === 0) target.rightActive = true;
  }

  // Clamp the left edge to the nearest available trace.
  for (let column = 0; column < width; column += 1) {
    if (columns[column].hasData) {
      firstCoveredSample = { ...columns[column] };
      break;
    }
  }
  if (!firstCoveredSample) {
    const ordered = [...trace].sort((a, b) => a.timeSec - b.timeSec);
    const nearest =
      [...ordered].reverse().find((sample) =>
        sample.timeSec <= viewportStartSec,
      ) ?? ordered.find((sample) =>
        sample.timeSec >= viewportStartSec,
      );
    if (nearest) {
      firstCoveredSample = {
        hasData: true,
        minSpeed: nearest.renderedSpeed,
        maxSpeed: nearest.renderedSpeed,
        leftActive: nearest.renderedSpeed > 0 && nearest.direction === 1,
        rightActive: nearest.renderedSpeed > 0 && nearest.direction === 0,
      };
    }
  }

  // Hold preceding coverage through gaps and all remaining columns.
  let held: SpeedCurveColumnCoverage | null = firstCoveredSample;
  for (let column = 0; column < width; column += 1) {
    if (columns[column].hasData) {
      held = { ...columns[column] };
    } else if (held) {
      columns[column] = { ...held };
    }
  }
  return columns;
}

export function mergeShortSpeedCurveRuns(
  classes: readonly SpeedCurveDirectionClass[],
  shortRunLength = 2,
): SpeedCurveDirectionClass[] {
  if (classes.length === 0) return [];
  const runs = batchSpeedCurveRuns(classes);
  const merged = [...classes];

  for (let pass = 0; pass < 2; pass += 1) {
    for (let runIndex = 0; runIndex < runs.length; runIndex += 1) {
      const run = runs[runIndex];
      const length = run.endColumn - run.startColumn + 1;
      if (length > shortRunLength) continue;

      const left = runIndex > 0 ? runs[runIndex - 1].className : null;
      const right =
        runIndex + 1 < runs.length ? runs[runIndex + 1].className : null;
      let replacement: SpeedCurveDirectionClass;
      if (left && right && left === right) {
        replacement = left;
      } else if (left && right) {
        replacement = "mixed";
      } else if (left) {
        replacement = left;
      } else if (right) {
        replacement = right;
      } else {
        replacement = run.className;
      }

      for (let column = run.startColumn; column <= run.endColumn; column += 1) {
        merged[column] = replacement;
      }
    }
  }
  return mergeShortSpeedCurveRunsPass(merged, shortRunLength);
}

function mergeShortSpeedCurveRunsPass(
  classes: readonly SpeedCurveDirectionClass[],
  shortRunLength: number,
): SpeedCurveDirectionClass[] {
  const runs = batchSpeedCurveRuns(classes);
  const merged = [...classes];
  for (let runIndex = 0; runIndex < runs.length; runIndex += 1) {
    const run = runs[runIndex];
    if (run.endColumn - run.startColumn + 1 > shortRunLength) continue;
    const left = runIndex > 0 ? runs[runIndex - 1].className : null;
    const right =
      runIndex + 1 < runs.length ? runs[runIndex + 1].className : null;
    const replacement =
      left && right && left === right
        ? left
        : left && right
          ? "mixed"
          : left ?? right ?? run.className;
    for (let column = run.startColumn; column <= run.endColumn; column += 1) {
      merged[column] = replacement;
    }
  }
  return merged;
}

export function batchSpeedCurveRuns(
  classes: readonly SpeedCurveDirectionClass[],
): SpeedCurveRun[] {
  const runs: SpeedCurveRun[] = [];
  for (let index = 0; index < classes.length; index += 1) {
    const current = classes[index];
    let end = index;
    while (end + 1 < classes.length && classes[end + 1] === current) {
      end += 1;
    }
    runs.push({
      className: current,
      startColumn: index,
      endColumn: end,
    });
    index = end;
  }
  return runs;
}
