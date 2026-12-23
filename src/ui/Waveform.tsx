import { useEffect, useRef, useState } from "react";
import type { AudioFrame } from "../audio/types";
import type { Block } from "../blocks/types";
import type { MotionFrameTrace } from "../motion/renderMotion";
import { decideWaveformPointerAction } from "../motion/playback";
import type { MotionEvent } from "../motion/types";

export interface TimeRange {
  startSec: number;
  endSec: number;
}

interface WaveformProps {
  frames: readonly AudioFrame[];
  frameTrace: readonly MotionFrameTrace[];
  blocks: readonly Block[];
  durationSec: number;
  selection: TimeRange | null;
  onSelectionChange: (range: TimeRange | null) => void;
  playheadTime: number;
  onSeek: (timeSec: number) => void;
  referenceEvents?: readonly MotionEvent[];
}

const CANVAS_HEIGHT = 180;
const SPEED_MAX = 90;

export function Waveform({
  frames,
  frameTrace,
  blocks,
  durationSec,
  selection,
  onSelectionChange,
  playheadTime,
  onSeek,
  referenceEvents,
}: WaveformProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [width, setWidth] = useState(800);
  const dragStartSecRef = useRef<number | null>(null);
  const dragStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(200, Math.floor(el.clientWidth));
      setWidth(next);
    };
    updateWidth();

    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(CANVAS_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    const bgColor = isDark ? "#12161d" : "#f8fafc";
    const gridColor = isDark ? "#263040" : "#e2e8f0";
    const peakColor = isDark ? "rgba(120, 165, 220, 0.4)" : "rgba(59, 110, 165, 0.35)";
    const rmsColor = isDark ? "rgba(120, 175, 240, 0.85)" : "rgba(47, 93, 143, 0.85)";
    const vadColor = isDark ? "rgba(34, 197, 94, 0.35)" : "rgba(22, 163, 74, 0.35)";
    const speedLineColor = isDark ? "#fb923c" : "#ea580c";
    const boundaryColor = isDark ? "rgba(255,255,255,0.28)" : "rgba(15,23,42,0.25)";
    const selectionFill = isDark
      ? "rgba(239, 68, 68, 0.25)"
      : "rgba(220, 38, 38, 0.18)";
    const selectionStroke = isDark ? "#f87171" : "#dc2626";

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, CANVAS_HEIGHT);

    const midY = CANVAS_HEIGHT / 2;

    // Horizontal reference lines
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    if (frames.length === 0 || durationSec <= 0) {
      return;
    }

    // Downsample waveform per pixel column (O(frames), fast even for long tracks)
    const maxPeak = new Float32Array(width);
    const maxRms = new Float32Array(width);
    const hasVoice = new Uint8Array(width);

    for (let i = 0; i < frames.length; i += 1) {
      const f = frames[i];
      const x = Math.min(
        width - 1,
        Math.max(0, Math.floor((f.timeSec / durationSec) * width)),
      );
      if (f.peak > maxPeak[x]) maxPeak[x] = f.peak;
      if (f.mainRms > maxRms[x]) maxRms[x] = f.mainRms;
      if (f.voiceActive) hasVoice[x] = 1;
    }

    // Voice activity strip along the bottom edge
    ctx.fillStyle = vadColor;
    for (let x = 0; x < width; x += 1) {
      if (hasVoice[x]) {
        ctx.fillRect(x, CANVAS_HEIGHT - 5, 1, 5);
      }
    }

    // Peak envelope
    ctx.fillStyle = peakColor;
    for (let x = 0; x < width; x += 1) {
      const h = Math.max(0, Math.min(1, maxPeak[x])) * (midY - 8);
      if (h > 0.5) {
        ctx.fillRect(x, midY - h, 1, h * 2);
      }
    }

    // RMS envelope
    ctx.fillStyle = rmsColor;
    for (let x = 0; x < width; x += 1) {
      const h = Math.max(0, Math.min(1, maxRms[x])) * (midY - 8);
      if (h > 0.5) {
        ctx.fillRect(x, midY - h, 1, h * 2);
      }
    }

    // Block boundaries
    ctx.strokeStyle = boundaryColor;
    ctx.setLineDash([4, 3]);
    for (let i = 1; i < blocks.length; i += 1) {
      const bx = Math.round((blocks[i].startSec / durationSec) * width) + 0.5;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, CANVAS_HEIGHT);
      ctx.stroke();
    }

    if (referenceEvents && referenceEvents.length > 0) {
      const referencePerCol = new Float32Array(width);
      const referenceHasData = new Uint8Array(width);
      for (let i = 0; i < referenceEvents.length; i += 1) {
        const event = referenceEvents[i];
        const nextTime =
          i + 1 < referenceEvents.length
            ? referenceEvents[i + 1].time100ms / 10
            : durationSec;
        const startX = Math.max(
          0,
          Math.min(width - 1, Math.floor((event.time100ms / 10 / durationSec) * width)),
        );
        const endX = Math.max(
          startX,
          Math.min(width - 1, Math.ceil((nextTime / durationSec) * width)),
        );
        for (let x = startX; x <= endX; x += 1) {
          referencePerCol[x] = Math.max(referencePerCol[x], event.speed);
          referenceHasData[x] = 1;
        }
      }
      ctx.strokeStyle = isDark ? "#c4b5d9" : "#8d7a9d";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      let startedReference = false;
      for (let x = 0; x < width; x += 1) {
        if (!referenceHasData[x]) continue;
        const y =
          CANVAS_HEIGHT -
          8 -
          (Math.max(0, Math.min(1, referencePerCol[x] / SPEED_MAX)) *
            (CANVAS_HEIGHT - 16));
        if (!startedReference) {
          ctx.moveTo(x, y);
          startedReference = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.setLineDash([]);

    // Generated speed curve overlay (0..90 mapped bottom-to-top)
    if (frameTrace.length > 0) {
      const maxSpeedPerCol = new Float32Array(width);
      const minSpeedPerCol = new Float32Array(width);
      const colHasData = new Uint8Array(width);

      for (let i = 0; i < frameTrace.length; i += 1) {
        const t = frameTrace[i];
        const x = Math.min(
          width - 1,
          Math.max(0, Math.floor((t.timeSec / durationSec) * width)),
        );
        if (!colHasData[x]) {
          minSpeedPerCol[x] = t.renderedSpeed;
          maxSpeedPerCol[x] = t.renderedSpeed;
          colHasData[x] = 1;
        } else {
          if (t.renderedSpeed < minSpeedPerCol[x]) {
            minSpeedPerCol[x] = t.renderedSpeed;
          }
          if (t.renderedSpeed > maxSpeedPerCol[x]) {
            maxSpeedPerCol[x] = t.renderedSpeed;
          }
        }
      }

      // Filled min/max envelope makes short rests visible on long tracks.
      ctx.fillStyle = isDark
        ? "rgba(251, 146, 60, 0.14)"
        : "rgba(234, 88, 12, 0.12)";
      ctx.beginPath();
      let startedUpper = false;
      for (let x = 0; x < width; x += 1) {
        if (!colHasData[x]) continue;
        const y =
          CANVAS_HEIGHT -
          8 -
          (Math.max(0, Math.min(1, maxSpeedPerCol[x] / SPEED_MAX)) *
            (CANVAS_HEIGHT - 16));
        if (!startedUpper) {
          ctx.moveTo(x, y);
          startedUpper = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      for (let x = width - 1; x >= 0; x -= 1) {
        if (!colHasData[x]) continue;
        const y =
          CANVAS_HEIGHT -
          8 -
          (Math.max(0, Math.min(1, minSpeedPerCol[x] / SPEED_MAX)) *
            (CANVAS_HEIGHT - 16));
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = speedLineColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let started = false;
      for (let x = 0; x < width; x += 1) {
        if (!colHasData[x]) continue;
        const speedNorm = Math.max(0, Math.min(1, maxSpeedPerCol[x] / SPEED_MAX));
        const y = CANVAS_HEIGHT - 8 - speedNorm * (CANVAS_HEIGHT - 16);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    // Selection overlay
    if (selection && selection.endSec > selection.startSec) {
      const sx = (selection.startSec / durationSec) * width;
      const ex = (selection.endSec / durationSec) * width;
      ctx.fillStyle = selectionFill;
      ctx.fillRect(sx, 0, Math.max(1, ex - sx), CANVAS_HEIGHT);
      ctx.strokeStyle = selectionStroke;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + 0.5, 0.5, Math.max(1, ex - sx - 1), CANVAS_HEIGHT - 1);
    }

    if (playheadTime >= 0 && playheadTime <= durationSec) {
      const px = (playheadTime / durationSec) * width;
      ctx.strokeStyle = isDark ? "#fef08a" : "#b45309";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 0.5, 0);
      ctx.lineTo(px + 0.5, CANVAS_HEIGHT);
      ctx.stroke();
    }
  }, [frames, frameTrace, blocks, durationSec, width, selection, playheadTime, referenceEvents]);

  const timeFromClientX = (clientX: number): number => {
    const canvas = canvasRef.current;
    if (!canvas || durationSec <= 0) return 0;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * durationSec * 10) / 10;
  };

  return (
    <div ref={containerRef} className="waveform-container">
      <div className="waveform-legend">
        <span>波形（薄: Peak / 濃: RMS）</span>
        <span className="legend-item legend-item--speed">生成スピード (0–90)</span>
        <span className="legend-item legend-item--vad">有声区間</span>
        <span className="waveform-legend__hint">
          波形上をドラッグして範囲選択
        </span>
      </div>
      <canvas
        ref={canvasRef}
        className="waveform-canvas"
        style={{ height: `${CANVAS_HEIGHT}px` }}
        onPointerDown={(e) => {
          if (durationSec <= 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const start = timeFromClientX(e.clientX);
          dragStartSecRef.current = start;
          dragStartXRef.current = e.clientX;
          onSelectionChange({ startSec: start, endSec: start });
        }}
        onPointerMove={(e) => {
          if (dragStartSecRef.current === null) return;
          const curr = timeFromClientX(e.clientX);
          const startSec = Math.min(dragStartSecRef.current, curr);
          const endSec = Math.max(dragStartSecRef.current, curr);
          onSelectionChange({ startSec, endSec });
        }}
        onPointerUp={(e) => {
          if (dragStartSecRef.current === null) return;
          const end = timeFromClientX(e.clientX);
          const start = dragStartSecRef.current;
          dragStartSecRef.current = null;
          const startX = dragStartXRef.current;
          dragStartXRef.current = null;
          const startSec = Math.min(start, end);
          const endSec = Math.max(start, end);
          if (
            startX !== null &&
            decideWaveformPointerAction(e.clientX - startX) === "seek"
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
    </div>
  );
}
