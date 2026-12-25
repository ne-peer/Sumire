import { describe, expect, it } from "vitest";
import {
  isSilenceStopShortcutChecked,
  silenceStopShortcutThreshold,
} from "./silenceStopShortcut";

describe("silence-stop threshold shortcut", () => {
  it("is checked only for the exact -35 dB threshold", () => {
    expect(isSilenceStopShortcutChecked(-35)).toBe(true);
    expect(isSilenceStopShortcutChecked(null)).toBe(false);
    expect(isSilenceStopShortcutChecked(-34.9)).toBe(false);
    expect(isSilenceStopShortcutChecked(-50)).toBe(false);
  });

  it("sets -35 dB when checked and automatic when unchecked", () => {
    expect(silenceStopShortcutThreshold(true)).toBe(-35);
    expect(silenceStopShortcutThreshold(false)).toBeNull();
    expect(silenceStopShortcutThreshold(false)).not.toBe(-50);
  });
});
