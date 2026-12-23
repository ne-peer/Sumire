import type { RawAudioAnalysis, RawAudioFrame } from "./types";
import { parseWavBlobIncrementally } from "./wavParser";

export interface DecodeAudioOptions {
  onProgress?: (progress01: number) => void;
}

function isLikelyWavFile(fileName: string, mimeType: string): boolean {
  const lowerName = fileName.toLowerCase();
  const lowerMime = mimeType.toLowerCase();
  return (
    lowerName.endsWith(".wav") ||
    lowerMime === "audio/wav" ||
    lowerMime === "audio/wave" ||
    lowerMime === "audio/x-wav"
  );
}

/**
 * Extracts 100 ms RMS/peak frames from an AudioBuffer without keeping the buffer.
 */
export function extractFramesFromAudioBuffer(
  audioBuffer: AudioBuffer,
  fileName: string,
): RawAudioAnalysis {
  const sampleRate = audioBuffer.sampleRate;
  const channelCount = audioBuffer.numberOfChannels;
  const totalSamples = audioBuffer.length;
  const durationSec = audioBuffer.duration;

  const leftData = channelCount >= 1 ? audioBuffer.getChannelData(0) : new Float32Array(0);
  const rightData =
    channelCount >= 2 ? audioBuffer.getChannelData(1) : leftData;

  const frames: RawAudioFrame[] = [];
  let frameIndex = 0;
  let startSample = 0;

  while (startSample < totalSamples) {
    const endSample = Math.min(
      totalSamples,
      Math.max(startSample + 1, Math.round((frameIndex + 1) * sampleRate * 0.1)),
    );
    const count = endSample - startSample;
    let sumSqLeft = 0;
    let sumSqRight = 0;
    let peakLeft = 0;
    let peakRight = 0;

    for (let i = startSample; i < endSample; i += 1) {
      const l = leftData[i];
      const absL = Math.abs(l);
      sumSqLeft += l * l;
      if (absL > peakLeft) {
        peakLeft = absL;
      }

      if (channelCount >= 2) {
        const r = rightData[i];
        const absR = Math.abs(r);
        sumSqRight += r * r;
        if (absR > peakRight) {
          peakRight = absR;
        }
      }
    }

    const leftRms = Math.sqrt(sumSqLeft / count);
    const rightRms = channelCount >= 2 ? Math.sqrt(sumSqRight / count) : leftRms;

    frames.push({
      index: frameIndex,
      timeSec: Math.round(frameIndex * 100) / 1000,
      leftRms,
      rightRms,
      leftPeak: peakLeft,
      rightPeak: channelCount >= 2 ? peakRight : peakLeft,
    });

    frameIndex += 1;
    startSample = endSample;
  }

  return {
    fileName,
    durationSec,
    sampleRate,
    channelCount,
    decoder: "web-audio",
    frames,
  };
}

/**
 * Decodes a local audio File/Blob into 100 ms frames.
 *
 * - WAV files are parsed incrementally in small chunks so long stereo WAVs do not
 *   retain full decoded PCM in memory.
 * - Non-WAV formats (or unsupported WAV subformats) fall back to Web Audio API
 *   `AudioContext.decodeAudioData`, which decodes the full track into memory
 *   temporarily and may be constrained on very long compressed files.
 */
export async function decodeLocalAudio(
  file: Blob,
  options: DecodeAudioOptions = {},
): Promise<RawAudioAnalysis> {
  const fileName = file instanceof File ? file.name : "audio";
  const mimeType = file.type ?? "";

  if (isLikelyWavFile(fileName, mimeType)) {
    try {
      return await parseWavBlobIncrementally(file, {
        fileName,
        onProgress: options.onProgress,
      });
    } catch (wavError) {
      // Fall back to Web Audio API for non-standard WAV codecs (e.g. ADPCM)
      if (typeof AudioContext === "undefined") {
        throw wavError;
      }
    }
  }

  const AudioCtx =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

  if (!AudioCtx) {
    throw new Error(
      "Web Audio API is unavailable in this environment for non-WAV decoding.",
    );
  }

  options.onProgress?.(0.1);
  const arrayBuffer = await file.arrayBuffer();
  options.onProgress?.(0.4);

  const audioCtx = new AudioCtx();
  try {
    let decoded: AudioBuffer;
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer);
    } catch {
      throw new Error(
        "このブラウザでデコードできない音声形式または破損したファイルです。",
      );
    }
    options.onProgress?.(0.85);
    const result = extractFramesFromAudioBuffer(decoded, fileName);
    options.onProgress?.(1);
    return result;
  } finally {
    await audioCtx.close().catch(() => {});
  }
}
