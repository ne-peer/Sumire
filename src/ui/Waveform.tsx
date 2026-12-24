import { useEffect, useRef, useState } from "react";
import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import type { MotionFrameTrace } from "../motion/renderMotion";
import { decideWaveformPointerAction } from "../motion/playback";
import type { MotionEvent } from "../motion/types";
import type { BlockDefinition } from "../blocks/definitions";
import { formatTime, readableTextColor } from "./format";
import {
  aggregateHeldSpeedCurveColumns,
  batchSpeedCurveRuns,
  mergeShortSpeedCurveRuns,
  type SpeedCurveDirectionClass,
} from "./speedCurveColumn";
import {
  centerViewportOnTime,
  followViewport,
  getReferenceCurveVisibility,
  moveViewportByOverviewDelta,
  panViewportByWheel,
  shouldShowOverview,
  zoomViewport,
  type ViewportRange,
} from "./waveformViewport";

export interface TimeRange {
  startSec: number;
  endSec: number;
}

interface WaveformProps {
  frames: readonly AudioFrame[];
  frameTrace: readonly MotionFrameTrace[];
  blocks: readonly Block[];
  definitions?: readonly BlockDefinition[];
  durationSec: number;
  channelCount: number;
  selection: TimeRange | null;
  onSelectionChange: (range: TimeRange | null) => void;
  playheadTime: number;
  isPlaying: boolean;
  viewportResumeKey: number;
  selectedBlockId: string | null;
  onSelectBlock: (id: string) => void;
  onPreviewBoundaryResize: (boundaryIndex: number, newTimeSec: number) => void;
  onCommitBoundaryResize: () => void;
  onSeek: (timeSec: number) => void;
  referenceEvents?: readonly MotionEvent[];
  referenceConverted: boolean;
}

const CANVAS_HEIGHT = 240;
const BLOCK_LABEL_HEIGHT = 28;
const MIN_MAIN_WIDTH = 200;
const SPEED_MAX = 100;
const SPEED_PLOT_TOP = 164;
const SPEED_PLOT_BOTTOM = CANVAS_HEIGHT - 12;

function rgbaFromHex(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function OverviewMap({
  frames,
  blocks,
  definitions,
  durationSec,
  channelCount,
  playheadTime,
  viewport,
  onViewportChange,
  onManualInteraction,
}: {
  frames: readonly AudioFrame[];
  blocks: readonly Block[];
  definitions: readonly BlockDefinition[];
  durationSec: number;
  channelCount: number;
  playheadTime: number;
  viewport: ViewportRange;
  onViewportChange: (next: ViewportRange) => void;
  onManualInteraction: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startViewport: ViewportRange;
    draggingFrame: boolean;
    moved: boolean;
  } | null>(null);
  const [width, setWidth] = useState(800);
  const height = 58;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const updateWidth = () =>
      setWidth(Math.max(MIN_MAIN_WIDTH, Math.floor(element.clientWidth)));
    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#f8f5fc";
    ctx.fillRect(0, 0, width, height);
    const peaks = new Float32Array(width);
    for (const frame of frames) {
      const x = Math.max(
        0,
        Math.min(width - 1, Math.floor((frame.timeSec / durationSec) * width)),
      );
      peaks[x] = Math.max(
        peaks[x],
        channelCount >= 2
          ? Math.max(frame.leftPeak, frame.rightPeak)
          : frame.leftPeak,
      );
    }
    ctx.fillStyle = "rgba(119, 87, 154, 0.55)";
    const midY = height / 2;
    for (let x = 0; x < width; x += 1) {
      const barHeight = peaks[x] * (midY - 4);
      if (barHeight > 0.5) ctx.fillRect(x, midY - barHeight, 1, barHeight * 2);
    }
  }, [channelCount, durationSec, frames, width]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const handleWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(
        0,
        Math.min(1, (event.clientX - rect.left) / rect.width),
      );
      const timeSec = ratio * durationSec;
      const anchorRatio =
        (timeSec - viewport.startSec) /
        (viewport.endSec - viewport.startSec);
      onManualInteraction();
      onViewportChange(
        event.shiftKey
          ? panViewportByWheel(
              viewport,
              durationSec,
              event.deltaX !== 0 ? event.deltaX : event.deltaY,
            )
          : zoomViewport(viewport, durationSec, event.deltaY < 0, anchorRatio),
      );
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [
    durationSec,
    onManualInteraction,
    onViewportChange,
    viewport.endSec,
    viewport.startSec,
  ]);

  const viewportLeft = (viewport.startSec / durationSec) * 100;
  const viewportWidth =
    ((viewport.endSec - viewport.startSec) / durationSec) * 100;

  const ratioFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const finishDrag = (pointerId: number) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== pointerId) return null;
    dragRef.current = null;
    const container = containerRef.current;
    if (container?.hasPointerCapture(pointerId)) {
      container.releasePointerCapture(pointerId);
    }
    return drag;
  };

  return (
    <div className="overview-map-wrapper">
      <span className="overview-map__label">全体表示</span>
      <div
        ref={containerRef}
        className="overview-map"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || dragRef.current) return;
          event.preventDefault();
          const target = event.target;
          const draggingFrame =
            target instanceof Element &&
            target.closest(".overview-map__viewport") !== null;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startViewport: viewport,
            draggingFrame,
            moved: false,
          };
          onManualInteraction();
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== event.pointerId || !drag.draggingFrame) {
            return;
          }
          event.preventDefault();
          const deltaPx = event.clientX - drag.startX;
          if (Math.abs(deltaPx) > 2) drag.moved = true;
          if (!drag.moved) return;
          const rect = containerRef.current?.getBoundingClientRect();
          if (!rect || rect.width <= 0) return;
          onViewportChange(
            moveViewportByOverviewDelta(
              drag.startViewport,
              durationSec,
              deltaPx / rect.width,
            ),
          );
        }}
        onPointerUp={(event) => {
          const drag = finishDrag(event.pointerId);
          if (!drag) return;
          if (!drag.moved) {
            onViewportChange(
              centerViewportOnTime(
                drag.startViewport,
                durationSec,
                ratioFromClientX(event.clientX) * durationSec,
              ),
            );
          }
        }}
        onPointerCancel={(event) => {
          finishDrag(event.pointerId);
        }}
        onLostPointerCapture={(event) => {
          if (dragRef.current?.pointerId === event.pointerId) {
            dragRef.current = null;
          }
        }}
        onDragStart={(event) => {
          event.preventDefault();
        }}
      >
        <canvas ref={canvasRef} className="overview-map__canvas" />
        <div className="overview-map__blocks" aria-hidden="true">
          {blocks.map((block) => (
            <span
              key={block.id}
              style={{
                left: `${(block.startSec / durationSec) * 100}%`,
                width: `${((block.endSec - block.startSec) / durationSec) * 100}%`,
                backgroundColor: rgbaFromHex(
                  definitions.find((definition) => definition.id === block.definitionId)?.color
                    ?? "#9A9A94",
                  0.3,
                ),
              }}
            />
          ))}
        </div>
        {playheadTime >= 0 && playheadTime <= durationSec && (
          <span
            className="overview-map__playhead"
            style={{ left: `${(playheadTime / durationSec) * 100}%` }}
            aria-hidden="true"
          />
        )}
        <div
          className="overview-map__viewport"
          role="slider"
          tabIndex={0}
          aria-label="波形表示範囲"
          aria-valuemin={0}
          aria-valuemax={durationSec}
          aria-valuenow={viewport.startSec}
          aria-valuetext={`${formatTime(viewport.startSec)} – ${formatTime(viewport.endSec)}`}
          style={{ left: `${viewportLeft}%`, width: `${viewportWidth}%` }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            onManualInteraction();
            const direction = event.key === "ArrowLeft" ? -1 : 1;
            onViewportChange(
              moveViewportByOverviewDelta(
                viewport,
                durationSec,
                direction * viewportWidth / 100,
              ),
            );
          }}
        />
      </div>
    </div>
  );
}

export function Waveform({
  frames,
  frameTrace,
  blocks,
  definitions = [],
  durationSec,
  channelCount,
  selection,
  onSelectionChange,
  playheadTime,
  isPlaying,
  viewportResumeKey,
  selectedBlockId,
  onSelectBlock,
  onPreviewBoundaryResize,
  onCommitBoundaryResize,
  onSeek,
  referenceEvents,
  referenceConverted,
}: WaveformProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartSecRef = useRef<number | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const draggingBoundaryRef = useRef<number | null>(null);
  const followPausedRef = useRef(false);
  const playbackLeftPausedViewportRef = useRef(false);
  const previousPlayingRef = useRef(isPlaying);
  const [width, setWidth] = useState(800);
  const [viewport, setViewport] = useState<ViewportRange>({
    startSec: 0,
    endSec: durationSec,
  });

  useEffect(() => {
    setViewport({ startSec: 0, endSec: durationSec });
    followPausedRef.current = false;
    playbackLeftPausedViewportRef.current = false;
  }, [durationSec]);

  useEffect(() => {
    const element = mainRef.current;
    if (!element) return;
    const updateWidth = () =>
      setWidth(Math.max(MIN_MAIN_WIDTH, Math.floor(element.clientWidth)));
    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const viewportDuration = Math.max(0, viewport.endSec - viewport.startSec);
  const referenceStyle = getReferenceCurveVisibility(
    Boolean(referenceEvents?.length),
    referenceConverted,
  );

  useEffect(() => {
    if (viewportResumeKey > 0) {
      followPausedRef.current = false;
      playbackLeftPausedViewportRef.current = false;
    }
  }, [viewportResumeKey]);

  useEffect(() => {
    if (isPlaying && !previousPlayingRef.current) {
      followPausedRef.current = false;
      playbackLeftPausedViewportRef.current = false;
    }
    previousPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying || !shouldShowOverview(durationSec)) return;
    if (followPausedRef.current) {
      if (playheadTime < viewport.startSec || playheadTime > viewport.endSec) {
        playbackLeftPausedViewportRef.current = true;
      } else if (playbackLeftPausedViewportRef.current) {
        followPausedRef.current = false;
        playbackLeftPausedViewportRef.current = false;
      }
      return;
    }
    const next = followViewport(viewport, durationSec, playheadTime);
    if (
      next.startSec !== viewport.startSec ||
      next.endSec !== viewport.endSec
    ) {
      setViewport(next);
    }
  }, [durationSec, isPlaying, playheadTime, viewport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(CANVAS_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bgColor = "#f8f5fc";
    const gridColor = "#d8c9e8";
    const peakColor = "rgba(119, 87, 154, 0.35)";
    const rmsColor = "rgba(91, 61, 125, 0.85)";
    const vadColor = "rgba(22, 163, 74, 0.35)";
    const referenceLineColor = "#c23f72";
    const selectionFill = "rgba(220, 38, 38, 0.18)";
    const selectionStroke = "#dc2626";

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, CANVAS_HEIGHT);
    if (durationSec <= 0 || viewportDuration <= 0) return;

    const xForTime = (timeSec: number) =>
      ((timeSec - viewport.startSec) / viewportDuration) * width;
    const bandTop = BLOCK_LABEL_HEIGHT - 2;
    const bandHeight = CANVAS_HEIGHT - bandTop - 3;
    for (const block of blocks) {
      const start = Math.max(block.startSec, viewport.startSec);
      const end = Math.min(block.endSec, viewport.endSec);
      if (end <= start) continue;
      const left = xForTime(start);
      const right = xForTime(end);
      ctx.fillStyle = rgbaFromHex(
        definitions.find((definition) => definition.id === block.definitionId)?.color
          ?? "#9A9A94",
        0.2,
      );
      roundedRect(ctx, left + 2, bandTop, Math.max(1, right - left - 4), bandHeight, 8);
      ctx.fill();
    }

    const waveformTop = BLOCK_LABEL_HEIGHT + 4;
    const waveformBottom = SPEED_PLOT_TOP - 8;
    const laneCount = channelCount >= 2 ? 2 : 1;
    const laneHeight = (waveformBottom - waveformTop) / laneCount;
    const laneCenters = Array.from(
      { length: laneCount },
      (_, index) => waveformTop + laneHeight * (index + 0.5),
    );
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (const centerY of laneCenters) {
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(width, centerY);
      ctx.stroke();
    }
    if (laneCount === 2) {
      ctx.beginPath();
      ctx.moveTo(0, waveformTop + laneHeight);
      ctx.lineTo(width, waveformTop + laneHeight);
      ctx.stroke();
    }

    const leftPeakByColumn = new Float32Array(width);
    const leftRmsByColumn = new Float32Array(width);
    const rightPeakByColumn = new Float32Array(width);
    const rightRmsByColumn = new Float32Array(width);
    const hasVoice = new Uint8Array(width);
    for (const frame of frames) {
      if (frame.timeSec < viewport.startSec || frame.timeSec > viewport.endSec) {
        continue;
      }
      const x = Math.max(
        0,
        Math.min(width - 1, Math.floor(xForTime(frame.timeSec))),
      );
      leftPeakByColumn[x] = Math.max(leftPeakByColumn[x], frame.leftPeak);
      leftRmsByColumn[x] = Math.max(leftRmsByColumn[x], frame.leftRms);
      rightPeakByColumn[x] = Math.max(rightPeakByColumn[x], frame.rightPeak);
      rightRmsByColumn[x] = Math.max(rightRmsByColumn[x], frame.rightRms);
      if (frame.voiceActive) hasVoice[x] = 1;
    }

    const drawWaveformLane = (
      peakByColumn: Float32Array,
      rmsByColumn: Float32Array,
      centerY: number,
      halfHeight: number,
    ) => {
      ctx.fillStyle = peakColor;
      for (let x = 0; x < width; x += 1) {
        const height = Math.max(0, Math.min(1, peakByColumn[x])) * halfHeight;
        if (height > 0.5) ctx.fillRect(x, centerY - height, 1, height * 2);
      }
      ctx.fillStyle = rmsColor;
      for (let x = 0; x < width; x += 1) {
        const height = Math.max(0, Math.min(1, rmsByColumn[x])) * halfHeight;
        if (height > 0.5) ctx.fillRect(x, centerY - height, 1, height * 2);
      }
    };

    const laneHalfHeight = laneHeight * 0.42;
    drawWaveformLane(
      leftPeakByColumn,
      leftRmsByColumn,
      laneCenters[0],
      laneHalfHeight,
    );
    if (laneCount === 2) {
      drawWaveformLane(
        rightPeakByColumn,
        rightRmsByColumn,
        laneCenters[1],
        laneHalfHeight,
      );
    }
    ctx.fillStyle = "#7d6d8f";
    ctx.font = "10px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("L", 5, waveformTop + 11);
    if (laneCount === 2) {
      ctx.fillText("R", 5, waveformTop + laneHeight + 11);
    }

    ctx.strokeStyle = gridColor;
    ctx.beginPath();
    ctx.moveTo(0, SPEED_PLOT_TOP);
    ctx.lineTo(width, SPEED_PLOT_TOP);
    ctx.moveTo(0, SPEED_PLOT_BOTTOM);
    ctx.lineTo(width, SPEED_PLOT_BOTTOM);
    ctx.moveTo(0, (SPEED_PLOT_TOP + SPEED_PLOT_BOTTOM) / 2);
    ctx.lineTo(width, (SPEED_PLOT_TOP + SPEED_PLOT_BOTTOM) / 2);
    ctx.stroke();

    const speedY = (speed: number, maxSpeed: number) =>
      SPEED_PLOT_BOTTOM -
      Math.max(0, Math.min(1, speed / maxSpeed)) *
        (SPEED_PLOT_BOTTOM - SPEED_PLOT_TOP);

    if (
      referenceEvents?.length &&
      (referenceStyle.referenceDashed || !referenceStyle.generated)
    ) {
      const referencePerCol = new Float32Array(width);
      const referenceHasData = new Uint8Array(width);
      for (let i = 0; i < referenceEvents.length; i += 1) {
        const event = referenceEvents[i];
        const eventStart = event.time100ms / 10;
        const nextTime =
          i + 1 < referenceEvents.length
            ? referenceEvents[i + 1].time100ms / 10
            : durationSec;
        if (nextTime < viewport.startSec || eventStart > viewport.endSec) continue;
        const startX = Math.max(
          0,
          Math.min(width - 1, Math.floor(xForTime(Math.max(eventStart, viewport.startSec)))),
        );
        const endX = Math.max(
          startX,
          Math.min(width - 1, Math.ceil(xForTime(Math.min(nextTime, viewport.endSec)))),
        );
        for (let x = startX; x <= endX; x += 1) {
          referencePerCol[x] = event.speed;
          referenceHasData[x] = 1;
        }
      }
      ctx.strokeStyle = referenceLineColor;
      ctx.lineWidth = 2;
      if (referenceStyle.referenceDashed) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      let started = false;
      for (let x = 0; x < width; x += 1) {
        if (!referenceHasData[x]) continue;
        const y = speedY(referencePerCol[x], 100);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (referenceStyle.generated && frameTrace.length > 0) {
      const coverage = aggregateHeldSpeedCurveColumns(
        frameTrace.map((trace) => ({
          timeSec: trace.timeSec,
          renderedSpeed: trace.renderedSpeed,
          direction: trace.direction,
        })),
        width,
        viewport.startSec,
        viewport.endSec,
      );
      const maxSpeedPerCol = new Float32Array(width);
      const minSpeedPerCol = new Float32Array(width);
      const colHasData = new Uint8Array(width);
      for (let x = 0; x < width; x += 1) {
        const column = coverage[x];
        if (!column?.hasData) continue;
        maxSpeedPerCol[x] = column.maxSpeed;
        minSpeedPerCol[x] = column.minSpeed;
        colHasData[x] = 1;
      }

      ctx.fillStyle = "rgba(155, 126, 183, 0.12)";
      ctx.beginPath();
      let startedUpper = false;
      for (let x = 0; x < width; x += 1) {
        if (!colHasData[x]) continue;
        const y = speedY(maxSpeedPerCol[x], SPEED_MAX);
        if (!startedUpper) {
          ctx.moveTo(x, y);
          startedUpper = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      for (let x = width - 1; x >= 0; x -= 1) {
        if (!colHasData[x]) continue;
        ctx.lineTo(x, speedY(minSpeedPerCol[x], SPEED_MAX));
      }
      ctx.closePath();
      ctx.fill();

      const columnClasses = new Array<SpeedCurveDirectionClass>(width).fill("stopped");
      for (let x = 0; x < width; x += 1) {
        const column = coverage[x];
        if (!column?.hasData) continue;
        if (column.leftActive && column.rightActive) columnClasses[x] = "mixed";
        else if (column.leftActive) columnClasses[x] = "left";
        else if (column.rightActive) columnClasses[x] = "right";
        else columnClasses[x] = "stopped";
      }

      const lineColors: Record<SpeedCurveDirectionClass, string> = {
        left: "#16A34A",
        right: "#DC2626",
        mixed: "#A16207",
        stopped: "#A8A29E",
      };
      const runs = batchSpeedCurveRuns(
        mergeShortSpeedCurveRuns(columnClasses, 2),
      );
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const run of runs) {
        ctx.strokeStyle = lineColors[run.className];
        ctx.beginPath();
        let started = false;
        const overlapStart = Math.max(0, run.startColumn - 1);
        const overlapEnd = Math.min(width - 1, run.endColumn + 1);
        for (let x = overlapStart; x <= overlapEnd; x += 1) {
          if (!colHasData[x]) continue;
          const y = speedY(maxSpeedPerCol[x], SPEED_MAX);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        if (started) ctx.stroke();
      }
    }

    ctx.fillStyle = vadColor;
    for (let x = 0; x < width; x += 1) {
      if (hasVoice[x]) ctx.fillRect(x, CANVAS_HEIGHT - 5, 1, 5);
    }

    if (selection && selection.endSec > selection.startSec) {
      const sx = xForTime(Math.max(selection.startSec, viewport.startSec));
      const ex = xForTime(Math.min(selection.endSec, viewport.endSec));
      if (ex > sx) {
        ctx.fillStyle = selectionFill;
        ctx.fillRect(sx, 0, ex - sx, CANVAS_HEIGHT);
        ctx.strokeStyle = selectionStroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 0.5, 0.5, Math.max(1, ex - sx - 1), CANVAS_HEIGHT - 1);
      }
    }

    if (
      playheadTime >= viewport.startSec &&
      playheadTime <= viewport.endSec
    ) {
      const px = xForTime(playheadTime);
      ctx.strokeStyle = "#8f63bd";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 0.5, 0);
      ctx.lineTo(px + 0.5, CANVAS_HEIGHT);
      ctx.stroke();
    }
  }, [
    blocks,
    channelCount,
    durationSec,
    frameTrace,
    frames,
    playheadTime,
    referenceEvents,
    referenceStyle.generated,
    referenceStyle.referenceDashed,
    selection,
    viewport,
    viewportDuration,
    width,
  ]);

  const timeFromClientX = (clientX: number): number => {
    const element = canvasRef.current;
    if (!element || viewportDuration <= 0) return 0;
    const rect = element.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round((viewport.startSec + ratio * viewportDuration) * 10) / 10;
  };

  useEffect(() => {
    const element = mainRef.current;
    if (!element || !shouldShowOverview(durationSec)) return;
    const handleWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(
        0,
        Math.min(1, (event.clientX - rect.left) / rect.width),
      );
      followPausedRef.current = true;
      playbackLeftPausedViewportRef.current = false;
      setViewport(
        event.shiftKey
          ? panViewportByWheel(
              viewport,
              durationSec,
              event.deltaX !== 0 ? event.deltaX : event.deltaY,
            )
          : zoomViewport(viewport, durationSec, event.deltaY < 0, ratio),
      );
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [durationSec, viewport]);

  const visibleBlocks = blocks
    .map((block, index) => ({ block, index }))
    .filter(
      ({ block }) =>
        block.endSec > viewport.startSec && block.startSec < viewport.endSec,
    );

  return (
    <div ref={containerRef} className="waveform-container">
      {shouldShowOverview(durationSec) && (
        <OverviewMap
          frames={frames}
          blocks={blocks}
          definitions={definitions}
          durationSec={durationSec}
          channelCount={channelCount}
          playheadTime={playheadTime}
          viewport={viewport}
          onViewportChange={setViewport}
          onManualInteraction={() => {
            followPausedRef.current = true;
            playbackLeftPausedViewportRef.current = false;
          }}
        />
      )}
      <div className="waveform-legend">
        <span>
          {channelCount >= 2
            ? "ステレオ波形（上: L / 下: R、薄: Peak / 濃: RMS）"
            : "波形（薄: Peak / 濃: RMS）"}
        </span>
        {referenceStyle.generated && (
          <span className="legend-item legend-item--generated">生成スピード (0–100)</span>
        )}
        {referenceStyle.generated && (
          <>
            <span className="legend-item legend-item--left">左 / 緑</span>
            <span className="legend-item legend-item--right">右 / 赤</span>
            <span className="legend-item legend-item--mixed">混合 / 黄</span>
            <span className="legend-item legend-item--stopped">停止 / 灰</span>
          </>
        )}
        {referenceEvents && referenceStyle.referenceDashed && (
          <span className="legend-item legend-item--reference legend-item--reference-dashed">
            参照CSV (0–100)
          </span>
        )}
        {referenceEvents && !referenceStyle.generated && (
          <span className="legend-item legend-item--reference">
            参照CSV (0–100)
          </span>
        )}
        <span className="legend-item legend-item--vad">有声区間</span>
        {shouldShowOverview(durationSec) && (
          <span className="waveform-legend__hint">
            ホイールで拡大・縮小 / Shift+ホイールで左右移動（表示範囲: {formatTime(viewport.startSec)} –{" "}
            {formatTime(viewport.endSec)}）
          </span>
        )}
        {!shouldShowOverview(durationSec) && (
          <span className="waveform-legend__hint">
            波形上をドラッグして範囲選択
          </span>
        )}
      </div>
      <div
        ref={mainRef}
        className="waveform-main"
      >
        <canvas
          ref={canvasRef}
          className="waveform-canvas"
          style={{ height: `${CANVAS_HEIGHT}px` }}
          onPointerDown={(event) => {
            if (durationSec <= 0 || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const start = timeFromClientX(event.clientX);
            dragStartSecRef.current = start;
            dragStartXRef.current = event.clientX;
            onSelectionChange({ startSec: start, endSec: start });
          }}
          onPointerMove={(event) => {
            if (dragStartSecRef.current === null) return;
            const current = timeFromClientX(event.clientX);
            onSelectionChange({
              startSec: Math.min(dragStartSecRef.current, current),
              endSec: Math.max(dragStartSecRef.current, current),
            });
          }}
          onPointerUp={(event) => {
            if (dragStartSecRef.current === null) return;
            const end = timeFromClientX(event.clientX);
            const start = dragStartSecRef.current;
            dragStartSecRef.current = null;
            const startX = dragStartXRef.current;
            dragStartXRef.current = null;
            const startSec = Math.min(start, end);
            const endSec = Math.max(start, end);
            if (
              startX !== null &&
              decideWaveformPointerAction(event.clientX - startX) === "seek"
            ) {
              onSelectionChange(null);
              onSeek(start);
            } else if (Math.abs(endSec - startSec) >= 0.1) {
              onSelectionChange({ startSec, endSec });
            } else {
              onSelectionChange(null);
            }
          }}
          onPointerCancel={() => {
            dragStartSecRef.current = null;
            dragStartXRef.current = null;
            onSelectionChange(null);
          }}
        />
        <div className="integrated-block-labels">
          {visibleBlocks.map(({ block, index }) => {
            const visibleStart = Math.max(block.startSec, viewport.startSec);
            const visibleEnd = Math.min(block.endSec, viewport.endSec);
            const left =
              ((visibleStart - viewport.startSec) / viewportDuration) * 100;
            const blockWidth =
              ((visibleEnd - visibleStart) / viewportDuration) * 100;
            const isCurrent =
              playheadTime >= block.startSec &&
              (playheadTime < block.endSec ||
                (playheadTime === durationSec && block.endSec === durationSec));
            const isSelected = block.id === selectedBlockId;
            const showType = blockWidth * width >= 88;
            return (
              <button
                key={block.id}
                type="button"
                className={`integrated-block-label${isCurrent ? " integrated-block-label--current" : ""}${isSelected ? " integrated-block-label--selected" : ""}`}
                style={{
                  left: `${left}%`,
                  width: `${blockWidth}%`,
                  backgroundColor: definitions.find((definition) =>
                    definition.id === block.definitionId
                  )?.color ?? "#9A9A94",
                  color: readableTextColor(
                    definitions.find((definition) =>
                      definition.id === block.definitionId
                    )?.color ?? "#9A9A94",
                  ),
                }}
                title={`#${index + 1} ${definitions.find((definition) => definition.id === block.definitionId)?.name ?? "定義なし"}: ${formatTime(block.startSec)} – ${formatTime(block.endSec)}`}
                aria-label={`ブロック ${index + 1}: ${definitions.find((definition) => definition.id === block.definitionId)?.name ?? "定義なし"}、${formatTime(block.startSec)}から${formatTime(block.endSec)}`}
                onClick={() => onSelectBlock(block.id)}
              >
                {blockWidth * width >= 24
                  ? `#${index + 1}${showType ? ` ${definitions.find((definition) => definition.id === block.definitionId)?.name ?? "定義なし"}` : ""}`
                  : null}
              </button>
            );
          })}
        </div>
        {blocks.slice(0, -1).map((block, index) => {
          const boundaryTime = block.endSec;
          if (
            boundaryTime <= viewport.startSec ||
            boundaryTime >= viewport.endSec
          ) {
            return null;
          }
          const left =
            ((boundaryTime - viewport.startSec) / viewportDuration) * 100;
          return (
            <div
              key={`${block.id}-boundary`}
              role="separator"
              aria-orientation="vertical"
              aria-label={`境界 ${formatTime(boundaryTime)} をドラッグして移動`}
              className="integrated-block-boundary"
              style={{ left: `${left}%` }}
              onPointerDown={(event) => {
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                draggingBoundaryRef.current = index;
              }}
              onPointerMove={(event) => {
                if (draggingBoundaryRef.current !== index) return;
                onPreviewBoundaryResize(index, timeFromClientX(event.clientX));
              }}
              onPointerUp={(event) => {
                if (draggingBoundaryRef.current !== index) return;
                draggingBoundaryRef.current = null;
                event.currentTarget.releasePointerCapture(event.pointerId);
                onCommitBoundaryResize();
              }}
              onPointerCancel={() => {
                if (draggingBoundaryRef.current !== index) return;
                draggingBoundaryRef.current = null;
                onCommitBoundaryResize();
              }}
            />
          );
        })}
        {playheadTime >= viewport.startSec &&
          playheadTime <= viewport.endSec && (
            <div
              className="integrated-block-playhead"
              style={{
                left: `${((playheadTime - viewport.startSec) / viewportDuration) * 100}%`,
              }}
              aria-hidden="true"
            />
          )}
      </div>
    </div>
  );
}
