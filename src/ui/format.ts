import type { BlockType } from "../blocks/types";

export const BLOCK_LABELS: Record<BlockType, string> = {
  stop: "停止 (stop)",
  tease: "焦らし (tease)",
  normal: "通常 (normal)",
  climax: "クライマックス (climax)",
  finish: "フィニッシュ (finish)",
};

export const BLOCK_SHORT_LABELS: Record<BlockType, string> = {
  stop: "停止",
  tease: "焦らし",
  normal: "通常",
  climax: "クライマックス",
  finish: "フィニッシュ",
};

export const BLOCK_COLORS: Record<BlockType, string> = {
  stop: "#9A9A94",
  tease: "#F2C8A8",
  normal: "#E8A06F",
  climax: "#D98B75",
  finish: "#C87579",
};

export const BLOCK_TEXT_COLORS: Record<BlockType, string> = {
  stop: "#FFFFFF",
  tease: "#5A3A2A",
  normal: "#4A2D25",
  climax: "#FFFFFF",
  finish: "#FFFFFF",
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
