import { describe, expect, it } from "vitest";
import { analyzeAudioFrames, selectMainChannel } from "./analyze";
import { computeExcitementScores } from "./excitement";
import { detectVoiceActivity } from "./voiceActivity";
import { parseWavBlobIncrementally } from "./wavParser";

function createSyntheticPcm16WavBlob(options: {
  sampleRate: number;
  durationSec: number;
  leftSampleAt: (tSec: number) => number;
  rightSampleAt?: (tSec: number) => number;
  includeJunkChunk?: boolean;
}): Blob {
  const { sampleRate, durationSec, leftSampleAt, rightSampleAt, includeJunkChunk } =
    options;
  const channels = rightSampleAt ? 2 : 1;
  const totalFrames = Math.round(sampleRate * durationSec);
  const dataSize = totalFrames * channels * 2;
  const junkChunkSize = includeJunkChunk ? 5 : 0; // odd size tests padding
  const junkTotalBytes = includeJunkChunk ? 8 + junkChunkSize + 1 : 0;

  const totalSize = 12 + junkTotalBytes + 24 + 8 + dataSize;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  let cursor = 0;
  writeStr(cursor, "RIFF");
  view.setUint32(cursor + 4, totalSize - 8, true);
  writeStr(cursor + 8, "WAVE");
  cursor += 12;

  if (includeJunkChunk) {
    writeStr(cursor, "JUNK");
    view.setUint32(cursor + 4, junkChunkSize, true);
    cursor += junkTotalBytes;
  }

  writeStr(cursor, "fmt ");
  view.setUint32(cursor + 4, 16, true);
  view.setUint16(cursor + 8, 1, true); // PCM
  view.setUint16(cursor + 10, channels, true);
  view.setUint32(cursor + 12, sampleRate, true);
  view.setUint32(cursor + 16, sampleRate * channels * 2, true);
  view.setUint16(cursor + 20, channels * 2, true);
  view.setUint16(cursor + 22, 16, true);
  cursor += 24;

  writeStr(cursor, "data");
  view.setUint32(cursor + 4, dataSize, true);
  cursor += 8;

  for (let i = 0; i < totalFrames; i += 1) {
    const t = i / sampleRate;
    const l = Math.max(-1, Math.min(1, leftSampleAt(t)));
    view.setInt16(cursor, Math.round(l * 32767), true);
    cursor += 2;
    if (rightSampleAt) {
      const r = Math.max(-1, Math.min(1, rightSampleAt(t)));
      view.setInt16(cursor, Math.round(r * 32767), true);
      cursor += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

describe("parseWavBlobIncrementally", () => {
  it("parses stereo 16-bit WAV across chunk boundaries without retaining PCM", async () => {
    const wavBlob = createSyntheticPcm16WavBlob({
      sampleRate: 8000,
      durationSec: 2.0,
      includeJunkChunk: true,
      leftSampleAt: (t) => 0.5 * Math.sin(2 * Math.PI * 440 * t),
      rightSampleAt: (t) => 0.1 * Math.sin(2 * Math.PI * 220 * t),
    });

    const raw = await parseWavBlobIncrementally(wavBlob, {
      fileName: "synthetic.wav",
      chunkBytes: 4096, // forces multiple slices across 64 KB payload
    });

    expect(raw.decoder).toBe("wav-chunked");
    expect(raw.sampleRate).toBe(8000);
    expect(raw.channelCount).toBe(2);
    expect(raw.durationSec).toBeCloseTo(2.0, 3);
    expect(raw.frames).toHaveLength(20);

    // Sine wave RMS is amplitude / sqrt(2)
    expect(raw.frames[5].leftRms).toBeCloseTo(0.5 / Math.SQRT2, 2);
    expect(raw.frames[5].rightRms).toBeCloseTo(0.1 / Math.SQRT2, 2);
    expect(raw.frames[5].leftPeak).toBeCloseTo(0.5, 2);
  });

  it("rejects non-WAV blobs with a clear error", async () => {
    const invalid = new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])]);
    await expect(parseWavBlobIncrementally(invalid)).rejects.toThrow(
      "Not a RIFF/WAVE file.",
    );
  });
});

describe("selectMainChannel and analyzeAudioFrames", () => {
  it("combines both channels while preserving the legacy channel summary helper", async () => {
    // Left: quiet background + brief burst; Right: sustained speech-like signal
    const wavBlob = createSyntheticPcm16WavBlob({
      sampleRate: 8000,
      durationSec: 4.0,
      leftSampleAt: (t) =>
        t >= 1.0 && t < 1.5 ? 0.25 * Math.sin(2 * Math.PI * 300 * t) : 0.002,
      rightSampleAt: (t) =>
        t >= 0.4 && t < 3.6 ? 0.4 * Math.sin(2 * Math.PI * 350 * t) : 0.002,
    });

    const raw = await parseWavBlobIncrementally(wavBlob, {
      fileName: "stereo-dialogue.wav",
    });

    const autoResult = analyzeAudioFrames(raw, { mainChannel: "auto" });
    expect(autoResult.analysisSource).toBe("combined");
    expect(autoResult.rightSummary.activeRatio).toBeGreaterThan(
      autoResult.leftSummary.activeRatio,
    );
    expect(autoResult.frames[20].mainRms).toBeCloseTo(
      autoResult.frames[20].rightRms,
    );

    const forcedLeft = analyzeAudioFrames(raw, { analysisSource: "left" });
    expect(forcedLeft.analysisSource).toBe("left");

    const monoCheck = selectMainChannel(raw.frames, 1, "right");
    expect(monoCheck.selected).toBe("left");
  });

  it("detects alternating and simultaneous activity from either stereo channel", async () => {
    const wavBlob = createSyntheticPcm16WavBlob({
      sampleRate: 8000,
      durationSec: 4,
      leftSampleAt: (t) => {
        if ((t >= 0.5 && t < 1.5) || (t >= 3 && t < 3.5)) {
          return 0.3 * Math.sin(2 * Math.PI * 300 * t);
        }
        return 0.001;
      },
      rightSampleAt: (t) => {
        if ((t >= 2 && t < 3) || (t >= 3 && t < 3.5)) {
          return -0.3 * Math.sin(2 * Math.PI * 300 * t);
        }
        return 0.001;
      },
    });
    const raw = await parseWavBlobIncrementally(wavBlob);
    const combined = analyzeAudioFrames(raw, {
      analysisSource: "combined",
      gapHangoverSec: 0,
    });
    const left = analyzeAudioFrames(raw, {
      analysisSource: "left",
      gapHangoverSec: 0,
    });
    const right = analyzeAudioFrames(raw, {
      analysisSource: "right",
      gapHangoverSec: 0,
    });

    expect(left.frames[7].voiceActive).toBe(true);
    expect(left.frames[25].voiceActive).toBe(false);
    expect(right.frames[7].voiceActive).toBe(false);
    expect(right.frames[25].voiceActive).toBe(true);
    expect(combined.frames[7].voiceActive).toBe(true);
    expect(combined.frames[25].voiceActive).toBe(true);
    expect(combined.frames[32].mainRms).toBeGreaterThan(0.2);

    const rightMutedRaw = {
      ...raw,
      frames: raw.frames.map((frame) => ({
        ...frame,
        rightRms: 0,
        rightPeak: 0,
      })),
    };
    const leftWithRightSignal = analyzeAudioFrames(raw, {
      analysisSource: "left",
      gapHangoverSec: 0,
    });
    const leftWithMutedRight = analyzeAudioFrames(rightMutedRaw, {
      analysisSource: "left",
      gapHangoverSec: 0,
    });
    expect(leftWithRightSignal.frames.map((frame) => [
      frame.mainRms,
      frame.voiceActive,
      frame.excitement,
    ])).toEqual(leftWithMutedRight.frames.map((frame) => [
      frame.mainRms,
      frame.voiceActive,
      frame.excitement,
    ]));
  });

  it("keeps mono analysis as a single equivalent source", async () => {
    const raw = await parseWavBlobIncrementally(createSyntheticPcm16WavBlob({
      sampleRate: 8000,
      durationSec: 1,
      leftSampleAt: () => 0.25,
    }));
    const combined = analyzeAudioFrames(raw, { analysisSource: "combined" });
    const left = analyzeAudioFrames(raw, { analysisSource: "left" });
    const right = analyzeAudioFrames(raw, { analysisSource: "right" });

    expect(raw.channelCount).toBe(1);
    expect(combined.frames.map((frame) => frame.mainRms)).toEqual(
      left.frames.map((frame) => frame.mainRms),
    );
    expect(right.frames.map((frame) => frame.mainRms)).toEqual(
      left.frames.map((frame) => frame.mainRms),
    );
  });
});

describe("detectVoiceActivity", () => {
  it("uses hangover to bridge short gaps and drops on long silence", () => {
    // 50 frames (5.0s): speech (0..1.5s), short 0.4s gap (1.5..1.9s), speech (1.9..3.0s), long silence (3.0..5.0s)
    const rms = Array.from({ length: 50 }, (_, i) => {
      if (i < 15) return 0.2;
      if (i < 19) return 0.001; // 0.4s gap < 1.0s hangover
      if (i < 30) return 0.2;
      return 0.001; // 2.0s silence > 1.0s hangover
    });

    const vad = detectVoiceActivity(rms, { gapHangoverSec: 1.0 });

    // Short gap should stay active due to hangover
    expect(vad.voiceActive.slice(15, 19).every(Boolean)).toBe(true);
    // End of long silence should be inactive
    expect(vad.voiceActive[49]).toBe(false);
  });

  it("respects manual silenceThresholdDb override", () => {
    const rms = [0.001, 0.02, 0.2];
    const vad = detectVoiceActivity(rms, {
      silenceThresholdDb: -20, // ~0.1 RMS
      gapHangoverSec: 0,
    });
    expect(vad.voiceActive).toEqual([false, false, true]);
  });
});

describe("computeExcitementScores", () => {
  it("smooths excitement over seconds and avoids spiking on a single impulse", () => {
    const n = 100; // 10 seconds
    const relativeLoudness = new Array(n).fill(0.2);
    relativeLoudness[20] = 1.0; // single 100 ms spike

    const scores = computeExcitementScores({
      relativeLoudness,
      speechContinuity: new Array(n).fill(0.8),
      voiceActive: new Array(n).fill(true),
      leftRms: new Array(n).fill(0.1),
      rightRms: new Array(n).fill(0.1),
      channelCount: 2,
    });

    expect(scores).toHaveLength(n);
    expect(scores.every((s) => s >= 0 && s <= 1)).toBe(true);
    // Single 100 ms spike should be heavily smoothed rather than jumping near 1.0
    expect(scores[20]).toBeLessThan(0.65);
    // Later track position with steady speech should trend slightly higher than start
    expect(scores[90]).toBeGreaterThan(scores[5]);
  });
});
