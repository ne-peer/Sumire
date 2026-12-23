import type { BlockType } from "../blocks/types";

export const BLOCK_LABELS: Record<BlockType, string> = {
  stop: "停止 (stop)",
  tease: "焦らし (tease)",
  normal: "通常 (normal)",
  finish: "フィニッシュ (finish)",
};

export const BLOCK_SHORT_LABELS: Record<BlockType, string> = {
  stop: "停止",
  tease: "焦らし",
  normal: "通常",
  finish: "フィニッシュ",
};

export const BLOCK_COLORS: Record<BlockType, string> = {
  stop: "#6b7280",
  tease: "#2563eb",
  normal: "#16a34a",
  finish: "#dc2626",
};

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00.0";
  }
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(1).padStart(4, "0");
  return `${mins}:${secs}`;
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) {
    return "0.0%";
  }
  return `${(ratio * 100).toFixed(1)}%`;
}
