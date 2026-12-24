import type { Block } from "../blocks/types";
import {
  STOP_DEFINITION_ID,
  TEASE_DEFINITION_ID,
  NORMAL_DEFINITION_ID,
  CLIMAX_DEFINITION_ID,
  FINISH_DEFINITION_ID,
} from "../blocks/definitions";
import type { Direction, MotionEvent } from "../motion/types";

export interface ReferenceCsvResult {
  fileName: string;
  events: MotionEvent[];
  warnings: string[];
  durationSec: number;
  rowCount: number;
  firstTimeSec: number;
  lastTimeSec: number;
  activeRatio: number;
  meanSpeed: number;
  medianSpeed: number;
  maxSpeed: number;
  directionFlipCount: number;
  restCount: number;
  coveredDurationSec: number;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function parseReferenceCsv(
  text: string,
  fileName: string,
  audioDurationSec: number,
): { reference: ReferenceCsvResult | null; errors: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const withoutBom = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const lines = withoutBom.replace(/(?:\r\n|\n|\r)+$/, "").split(/\r\n|\n|\r/);
  const events: MotionEvent[] = [];

  if (lines.length === 1 && lines[0].trim() === "") {
    return { reference: null, errors: ["参照CSVが空です。"] };
  }

  let previousTime: number | null = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line === "") continue;
    const parts = line.split(",");
    if (parts.length !== 3) {
      errors.push(`行 ${i + 1}: 3列（time,direction,speed）が必要です。`);
      continue;
    }
    const time = Number(parts[0].trim());
    const direction = Number(parts[1].trim());
    const speed = Number(parts[2].trim());
    if (!Number.isSafeInteger(time) || time < 0) {
      errors.push(`行 ${i + 1}: 時間は0以上の整数（100ms単位）で指定してください。`);
      continue;
    }
    if (direction !== 0 && direction !== 1) {
      errors.push(`行 ${i + 1}: direction は0または1です。`);
      continue;
    }
    if (!Number.isInteger(speed) || speed < 0 || speed > 100) {
      errors.push(`行 ${i + 1}: speed は0～100の整数です。`);
      continue;
    }
    if (previousTime !== null && time <= previousTime) {
      errors.push(`行 ${i + 1}: 時間が前の行より後ろになっていません。`);
      continue;
    }
    previousTime = time;
    events.push({ time100ms: time, direction: direction as Direction, speed });
  }

  if (errors.length > 0) {
    return { reference: null, errors };
  }
  if (events.length === 0) {
    return { reference: null, errors: ["有効な参照CSV行がありません。"] };
  }

  const duplicateWarnings = events.filter((event, i) =>
    i > 0 &&
    event.direction === events[i - 1].direction &&
    event.speed === events[i - 1].speed,
  );
  if (duplicateWarnings.length > 0) {
    warnings.push(`重複状態行が ${duplicateWarnings.length} 件あります（参照では許容します）。`);
  }
  if (events[events.length - 1].speed !== 0) {
    warnings.push("最終行が停止ではありません（参照では許容します）。");
  }

  const duration100ms = Math.max(0, Math.round(audioDurationSec * 10));
  const firstTimeSec = events[0].time100ms / 10;
  const lastTimeSec = events[events.length - 1].time100ms / 10;
  const coverage = Math.max(0, lastTimeSec - firstTimeSec);
  if (Math.abs(coverage - audioDurationSec) / Math.max(1, audioDurationSec) > 0.15) {
    warnings.push("参照CSVのカバー範囲が音声長と大きく異なります。");
  }

  let active100ms = 0;
  let restCount = 0;
  let activeSpeedWeighted = 0;
  let directionFlips = 0;
  let previousDirection: Direction | null = null;
  let previousStopped = true;
  const speedSamples: { value: number; weight: number }[] = [];

  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    const nextTime = i + 1 < events.length
      ? events[i + 1].time100ms
      : duration100ms;
    const span = Math.max(0, nextTime - event.time100ms);
    if (event.speed > 0 && span > 0) {
      active100ms += span;
      activeSpeedWeighted += event.speed * span;
      speedSamples.push({ value: event.speed, weight: span });
      if (previousDirection !== null && event.direction !== previousDirection) {
        directionFlips += 1;
      }
      previousDirection = event.direction;
      if (previousStopped) restCount += 1;
      previousStopped = false;
    } else if (event.speed === 0) {
      previousStopped = true;
      previousDirection = null;
    }
  }

  const activeRatio = duration100ms > 0 ? active100ms / duration100ms : 0;
  const meanSpeed = active100ms > 0 ? activeSpeedWeighted / active100ms : 0;
  const sortedSamples = [...speedSamples].sort((a, b) => a.value - b.value);
  const totalWeight = sortedSamples.reduce((sum, sample) => sum + sample.weight, 0);
  let cumulative = 0;
  let medianSpeed = 0;
  for (const sample of sortedSamples) {
    cumulative += sample.weight;
    if (cumulative >= totalWeight / 2) {
      medianSpeed = sample.value;
      break;
    }
  }

  return {
    reference: {
      fileName,
      events,
      warnings,
      durationSec: audioDurationSec,
      rowCount: events.length,
      firstTimeSec,
      lastTimeSec,
      activeRatio,
      meanSpeed,
      medianSpeed,
      maxSpeed: speedSamples.length > 0
        ? Math.max(...speedSamples.map((sample) => sample.value))
        : 0,
      directionFlipCount: directionFlips,
      restCount,
      coveredDurationSec: coverage,
    },
    errors: [],
  };
}

export function lookupReferenceState(
  reference: ReferenceCsvResult,
  timeSec: number,
): { speed: number; direction: Direction; signedSpeed: number; isStopped: boolean } {
  if (timeSec < reference.firstTimeSec) {
    return { speed: 0, direction: 0, signedSpeed: 0, isStopped: true };
  }
  let event = reference.events[0];
  for (const candidate of reference.events) {
    if (candidate.time100ms / 10 > timeSec) break;
    event = candidate;
  }
  if (event.time100ms / 10 > timeSec ||
      (event === reference.events[reference.events.length - 1] &&
       timeSec > reference.lastTimeSec &&
       event.speed === 0)) {
    return { speed: 0, direction: 0, signedSpeed: 0, isStopped: true };
  }
  const speed = event.speed;
  return {
    speed,
    direction: event.direction,
    signedSpeed: speed === 0 ? 0 : event.direction === 0 ? speed : -speed,
    isStopped: speed === 0,
  };
}

export function convertReferenceToBlocks(
  reference: ReferenceCsvResult,
  durationSec: number,
): Block[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  const duration100ms = Math.round(durationSec * 10);
  const labels = new Array<string>(duration100ms).fill(STOP_DEFINITION_ID);

  for (let i = 0; i < reference.events.length; i += 1) {
    const event = reference.events[i];
    const start = Math.max(0, event.time100ms);
    const end = i + 1 < reference.events.length
      ? reference.events[i + 1].time100ms
      : duration100ms;
    if (event.speed === 0) continue;
    const medianSpeed = (() => {
      const speed = event.speed;
      const speeds = [speed];
      for (let j = 0; j < reference.events.length; j += 1) {
        const candidate = reference.events[j];
        if (candidate.time100ms >= start - 20 &&
            candidate.time100ms <= end + 20 &&
            candidate.speed > 0) speeds.push(candidate.speed);
      }
      return median(speeds);
    })();
    const definitionId =
      medianSpeed <= 45
        ? TEASE_DEFINITION_ID
        : medianSpeed <= 60
          ? NORMAL_DEFINITION_ID
          : medianSpeed <= 75
            ? CLIMAX_DEFINITION_ID
            : FINISH_DEFINITION_ID;
    for (let frame = start; frame < Math.min(end, duration100ms); frame += 1) {
      labels[frame] = definitionId;
    }
  }

  for (let i = 0; i < reference.events.length; i += 1) {
    const event = reference.events[i];
    if (event.speed !== 0) continue;
    const end = i + 1 < reference.events.length
      ? reference.events[i + 1].time100ms
      : duration100ms;
    const start = event.time100ms;
    if (end <= start) continue;
    if (end - start < 40) continue;
    for (let frame = start; frame < Math.min(end, duration100ms); frame += 1) {
      labels[frame] = STOP_DEFINITION_ID;
    }
  }

  // Fill stopped intervals shorter than 4 seconds with the surrounding
  // active block type only for internal rests. This prevents stimulation
  // rests from fragmenting neighboring active blocks while preserving intro
  // and outro stops.
  for (let i = 0; i < duration100ms;) {
    if (labels[i] !== STOP_DEFINITION_ID) {
      i += 1;
      continue;
    }
    let end = i + 1;
    while (end < duration100ms && labels[end] === STOP_DEFINITION_ID) {
      end += 1;
    }
    if (end - i < 40) {
      let before: string | null = null;
      for (let frame = i - 1; frame >= 0; frame -= 1) {
        if (labels[frame] !== STOP_DEFINITION_ID) {
          before = labels[frame];
          break;
        }
      }
      let after: string | null = null;
      for (let frame = end; frame < duration100ms; frame += 1) {
        if (labels[frame] !== STOP_DEFINITION_ID) {
          after = labels[frame];
          break;
        }
      }
      if (before && after) {
        const surroundingType = before;
        for (let frame = i; frame < end; frame += 1) {
          labels[frame] = surroundingType;
        }
      }
    }
    i = end;
  }

  const rawBlocks: Block[] = [];
  let start = 0;
  let definitionId = labels[0] ?? STOP_DEFINITION_ID;
  for (let i = 1; i < duration100ms; i += 1) {
    if (labels[i] !== definitionId) {
      rawBlocks.push({
        id: `block-${rawBlocks.length + 1}`,
        definitionId,
        startSec: start / 10,
        endSec: i / 10,
        source: "manual",
        confidence: null,
        note: "Converted from reference CSV",
      });
      start = i;
      definitionId = labels[i];
    }
  }
  rawBlocks.push({
    id: `block-${rawBlocks.length + 1}`,
    definitionId,
    startSec: start / 10,
    endSec: durationSec,
    source: "manual",
    confidence: null,
    note: "Converted from reference CSV",
  });

  const merged: Block[] = [];
  for (const block of rawBlocks) {
    if (merged.length > 0 &&
        merged[merged.length - 1].definitionId === block.definitionId) {
      merged[merged.length - 1].endSec = block.endSec;
    } else {
      merged.push({ ...block });
    }
  }

  for (let i = 0; i < merged.length; i += 1) {
    const block = merged[i];
    if (block.endSec - block.startSec < 2 &&
        i > 0 &&
        i < merged.length - 1) {
      block.definitionId = merged[i - 1].definitionId;
    }
  }

  const finalBlocks: Block[] = [];
  for (const block of merged) {
    if (finalBlocks.length > 0 &&
        finalBlocks[finalBlocks.length - 1].definitionId === block.definitionId) {
      finalBlocks[finalBlocks.length - 1].endSec = block.endSec;
    } else {
      finalBlocks.push({ ...block });
    }
  }
  return finalBlocks;
}
