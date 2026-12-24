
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
