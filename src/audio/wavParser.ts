import type { RawAudioAnalysis, RawAudioFrame } from "./types";

const HEADER_READ_BYTES = 12;
const DEFAULT_CHUNK_BYTES = 512 * 1024; // 512 KiB per slice

export interface WavFormatInfo {
  audioFormat: number; // 1 = PCM, 3 = IEEE Float
  channelCount: number;
  sampleRate: number;
  bitsPerSample: number;
  blockAlign: number;
}

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

function parseFmtChunk(view: DataView): WavFormatInfo {
  if (view.byteLength < 16) {
    throw new Error("WAV fmt chunk is too short.");
  }

  let audioFormat = view.getUint16(0, true);
  const channelCount = view.getUint16(2, true);
  const sampleRate = view.getUint32(4, true);
  const blockAlign = view.getUint16(12, true);
  const bitsPerSample = view.getUint16(14, true);

  // WAVE_FORMAT_EXTENSIBLE (0xFFFE)
  if (audioFormat === 0xfffe) {
    if (view.byteLength < 40) {
      throw new Error("WAV extensible fmt chunk is incomplete.");
    }
    // SubFormat GUID starts at offset 24; first 2 bytes give PCM (1) or IEEE Float (3)
    audioFormat = view.getUint16(24, true);
  }

  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new Error(`Unsupported WAV audio format code: ${audioFormat}.`);
  }

  if (channelCount < 1 || sampleRate < 1 || blockAlign < 1) {
    throw new Error("Invalid WAV format parameters.");
  }

  const supportedPcmBits =
    audioFormat === 1 &&
    (bitsPerSample === 8 ||
      bitsPerSample === 16 ||
      bitsPerSample === 24 ||
      bitsPerSample === 32);
  const supportedFloatBits =
    audioFormat === 3 && (bitsPerSample === 32 || bitsPerSample === 64);

  if (!supportedPcmBits && !supportedFloatBits) {
    throw new Error(
      `Unsupported WAV bit depth (${bitsPerSample}-bit, format ${audioFormat}).`,
    );
  }

  return {
    audioFormat,
    channelCount,
    sampleRate,
    bitsPerSample,
    blockAlign,
  };
}

function readNormalizedSample(
  view: DataView,
  bytes: Uint8Array,
  offset: number,
  audioFormat: number,
  bitsPerSample: number,
): number {
  if (audioFormat === 3) {
    if (bitsPerSample === 32) {
      return Math.max(-1, Math.min(1, view.getFloat32(offset, true)));
    }
    return Math.max(-1, Math.min(1, view.getFloat64(offset, true)));
  }

  switch (bitsPerSample) {
    case 8:
      return (bytes[offset] - 128) / 128;
    case 16:
      return view.getInt16(offset, true) / 32768;
    case 24: {
      const b0 = bytes[offset];
      const b1 = bytes[offset + 1];
      const b2 = bytes[offset + 2];
      let val = b0 | (b1 << 8) | (b2 << 16);
      if (val & 0x800000) {
        val |= ~0xffffff;
      }
      return val / 8388608;
    }
    case 32:
      return view.getInt32(offset, true) / 2147483648;
    default:
      return 0;
  }
}

export interface ParseWavOptions {
  fileName?: string;
  chunkBytes?: number;
  onProgress?: (progress01: number) => void;
}

/**
 * Incrementally parses a WAV Blob/File in small slices and computes 100 ms
 * RMS/peak frames without retaining decoded PCM in memory.
 */
export async function parseWavBlobIncrementally(
  blob: Blob,
  options: ParseWavOptions = {},
): Promise<RawAudioAnalysis> {
  const fileName =
    options.fileName ?? (blob instanceof File ? blob.name : "audio.wav");
  const chunkBytes = Math.max(4096, options.chunkBytes ?? DEFAULT_CHUNK_BYTES);

  if (blob.size < HEADER_READ_BYTES) {
    throw new Error("File is too small to be a valid WAV file.");
  }

  const headerBuf = await blob.slice(0, HEADER_READ_BYTES).arrayBuffer();
  const headerView = new DataView(headerBuf);
  if (
    readFourCC(headerView, 0) !== "RIFF" ||
    readFourCC(headerView, 8) !== "WAVE"
  ) {
    throw new Error("Not a RIFF/WAVE file.");
  }

  let offset = HEADER_READ_BYTES;
  let fmt: WavFormatInfo | null = null;
  let dataOffset = -1;
  let dataSize = 0;

  // Scan RIFF subchunks without loading the data payload
  while (offset + 8 <= blob.size) {
    const chunkHeaderBuf = await blob.slice(offset, offset + 8).arrayBuffer();
    const chunkHeaderView = new DataView(chunkHeaderBuf);
    const chunkId = readFourCC(chunkHeaderView, 0);
    const chunkSize = chunkHeaderView.getUint32(4, true);
    const payloadStart = offset + 8;

    if (chunkId === "fmt ") {
      const fmtReadSize = Math.min(chunkSize, blob.size - payloadStart, 64);
      const fmtBuf = await blob
        .slice(payloadStart, payloadStart + fmtReadSize)
        .arrayBuffer();
      fmt = parseFmtChunk(new DataView(fmtBuf));
    } else if (chunkId === "data") {
      dataOffset = payloadStart;
      dataSize = Math.min(chunkSize, Math.max(0, blob.size - payloadStart));
      break;
    }

    const paddedSize = chunkSize + (chunkSize & 1);
    offset = payloadStart + paddedSize;
  }

  if (!fmt) {
    throw new Error("WAV file is missing a fmt chunk.");
  }
  if (dataOffset < 0) {
    throw new Error("WAV file is missing a data chunk.");
  }

  const bytesPerSample = fmt.bitsPerSample / 8;
  const totalSampleFrames = Math.floor(dataSize / fmt.blockAlign);
  const durationSec = totalSampleFrames / fmt.sampleRate;

  const frames: RawAudioFrame[] = [];
  if (totalSampleFrames === 0) {
    return {
      fileName,
      durationSec: 0,
      sampleRate: fmt.sampleRate,
      channelCount: fmt.channelCount,
      decoder: "wav-chunked",
      frames,
    };
  }

  let processedSampleFrames = 0;
  let frameIndex = 0;
  let frameEndSample = Math.max(
    1,
    Math.round((frameIndex + 1) * fmt.sampleRate * 0.1),
  );
  let frameSampleCount = 0;
  let sumSqLeft = 0;
  let sumSqRight = 0;
  let peakLeft = 0;
  let peakRight = 0;

  const flushFrame = () => {
    if (frameSampleCount === 0) {
      return;
    }
    const leftRms = Math.sqrt(sumSqLeft / frameSampleCount);
    const rightRms =
      fmt.channelCount >= 2 ? Math.sqrt(sumSqRight / frameSampleCount) : leftRms;
    frames.push({
      index: frameIndex,
      timeSec: Math.round(frameIndex * 100) / 1000,
      leftRms,
      rightRms,
      leftPeak: peakLeft,
      rightPeak: fmt.channelCount >= 2 ? peakRight : peakLeft,
    });
    frameIndex += 1;
    frameEndSample = Math.max(
      processedSampleFrames + 1,
      Math.round((frameIndex + 1) * fmt.sampleRate * 0.1),
    );
    frameSampleCount = 0;
    sumSqLeft = 0;
    sumSqRight = 0;
    peakLeft = 0;
    peakRight = 0;
  };

  let leftover = new Uint8Array(0);
  let dataCursor = 0;
  const usableDataBytes = totalSampleFrames * fmt.blockAlign;

  while (dataCursor < usableDataBytes) {
    const readEnd = Math.min(usableDataBytes, dataCursor + chunkBytes);
    const sliceBuf = await blob
      .slice(dataOffset + dataCursor, dataOffset + readEnd)
      .arrayBuffer();
    const sliceBytes = new Uint8Array(sliceBuf);

    let bufferBytes: Uint8Array;
    if (leftover.length > 0) {
      bufferBytes = new Uint8Array(leftover.length + sliceBytes.length);
      bufferBytes.set(leftover, 0);
      bufferBytes.set(sliceBytes, leftover.length);
    } else {
      bufferBytes = sliceBytes;
    }

    const completeFrames = Math.floor(bufferBytes.length / fmt.blockAlign);
    const consumedBytes = completeFrames * fmt.blockAlign;
    leftover =
      consumedBytes < bufferBytes.length
        ? bufferBytes.slice(consumedBytes)
        : new Uint8Array(0);

    const view = new DataView(
      bufferBytes.buffer,
      bufferBytes.byteOffset,
      consumedBytes,
    );

    for (let i = 0; i < completeFrames; i += 1) {
      const sampleBase = i * fmt.blockAlign;
      const left = readNormalizedSample(
        view,
        bufferBytes,
        sampleBase,
        fmt.audioFormat,
        fmt.bitsPerSample,
      );
      const absLeft = Math.abs(left);
      sumSqLeft += left * left;
      if (absLeft > peakLeft) {
        peakLeft = absLeft;
      }

      if (fmt.channelCount >= 2) {
        const right = readNormalizedSample(
          view,
          bufferBytes,
          sampleBase + bytesPerSample,
          fmt.audioFormat,
          fmt.bitsPerSample,
        );
        const absRight = Math.abs(right);
        sumSqRight += right * right;
        if (absRight > peakRight) {
          peakRight = absRight;
        }
      }

      frameSampleCount += 1;
      processedSampleFrames += 1;

      if (processedSampleFrames >= frameEndSample) {
        flushFrame();
      }
    }

    dataCursor = readEnd;
    if (options.onProgress && usableDataBytes > 0) {
      options.onProgress(Math.min(1, dataCursor / usableDataBytes));
    }
  }

  flushFrame();

  return {
    fileName,
    durationSec,
    sampleRate: fmt.sampleRate,
    channelCount: fmt.channelCount,
    decoder: "wav-chunked",
    frames,
  };
}
