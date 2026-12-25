export const SILENCE_STOP_THRESHOLD_DB = -35;

export function isSilenceStopShortcutChecked(
  silenceThresholdDb: number | null,
): boolean {
  return silenceThresholdDb === SILENCE_STOP_THRESHOLD_DB;
}

export function silenceStopShortcutThreshold(
  checked: boolean,
): number | null {
  return checked ? SILENCE_STOP_THRESHOLD_DB : null;
}
