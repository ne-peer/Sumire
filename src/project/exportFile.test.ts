import { describe, expect, it, vi } from "vitest";
import {
  createExportFileNames,
  isPickerCancellation,
  saveExportFile,
  type ExportFileHandle,
  type SaveFilePicker,
} from "./exportFile";

function fakeAudioHandle(): FileSystemFileHandle {
  return { name: "audio.wav" } as FileSystemFileHandle;
}

function fakeSaveHandle(
  name: string,
  write: (content: string) => Promise<void> = async () => undefined,
  close: () => Promise<void> = async () => undefined,
): ExportFileHandle {
  return {
    name,
    createWritable: async () => ({ write, close }),
  };
}

describe("export filenames", () => {
  const localDate = new Date(2026, 11, 26, 3, 4, 9);

  it("appends a zero-padded local timestamp to CSV and project names", () => {
    expect(createExportFileNames("track.wav", "_UFO", true, localDate)).toEqual({
      csv: "track_UFO_20261226-030409.csv",
      project: "track_20261226-030409.ufocsv.json",
    });
  });

  it("preserves legacy names when timestamps are disabled", () => {
    expect(createExportFileNames("track.wav", "_UFO", false, localDate)).toEqual({
      csv: "track_UFO.csv",
      project: "track.ufocsv.json",
    });
  });

  it("sanitizes only invalid audio-base characters without applying the suffix fallback", () => {
    expect(createExportFileNames("bad:name?.wav", "_UFO", false, localDate)).toEqual({
      csv: "bad_name__UFO.csv",
      project: "bad_name_.ufocsv.json",
    });
    expect(createExportFileNames("track.wav", "invalid/name", false, localDate).csv)
      .toBe("track_UFO.csv");
  });
});

describe("save-file flow", () => {
  const fileType = { description: "CSV file", accept: { "text/csv": [".csv"] } };

  it("opens the picker synchronously, writes, closes, and returns the actual name", async () => {
    const events: string[] = [];
    const fileHandle = fakeSaveHandle(
      "chosen-name.csv",
      async (content) => { events.push(`write:${content}`); },
      async () => { events.push("close"); },
    );
    const picker = vi.fn<SaveFilePicker>(async () => fileHandle);
    const downloadFallback = vi.fn();
    const savePromise = saveExportFile({
      audioHandle: fakeAudioHandle(),
      picker,
      suggestedName: "suggested.csv",
      content: "csv-content",
      fileType,
      downloadFallback,
    });

    expect(picker).toHaveBeenCalledOnce();
    expect(picker).toHaveBeenCalledWith({
      startIn: fakeAudioHandle(),
      suggestedName: "suggested.csv",
      types: [fileType],
    });
    await expect(savePromise).resolves.toEqual({
      kind: "saved",
      fileName: "chosen-name.csv",
    });
    expect(events).toEqual(["write:csv-content", "close"]);
    expect(downloadFallback).not.toHaveBeenCalled();
  });

  it("treats picker cancellation as AbortError without downloading", async () => {
    const downloadFallback = vi.fn();
    const cancellation = new DOMException("cancelled", "AbortError");
    const result = saveExportFile({
      audioHandle: fakeAudioHandle(),
      picker: vi.fn(async () => { throw cancellation; }),
      suggestedName: "suggested.csv",
      content: "csv-content",
      fileType,
      downloadFallback,
    });

    await expect(result).resolves.toEqual({ kind: "cancelled" });
    expect(isPickerCancellation(cancellation)).toBe(true);
    expect(downloadFallback).not.toHaveBeenCalled();
  });

  it("does not download a second copy after write failure", async () => {
    const downloadFallback = vi.fn();
    const picker = vi.fn<SaveFilePicker>(async () =>
      fakeSaveHandle("saved.csv", async () => { throw new Error("write failed"); }),
    );
    const result = saveExportFile({
      audioHandle: fakeAudioHandle(),
      picker,
      suggestedName: "suggested.csv",
      content: "csv-content",
      fileType,
      downloadFallback,
    });

    await expect(result).rejects.toThrow("write failed");
    expect(downloadFallback).not.toHaveBeenCalled();
  });

  it("uses the ordinary download fallback when the audio handle is missing", async () => {
    const picker = vi.fn<SaveFilePicker>();
    const downloadFallback = vi.fn();
    await expect(saveExportFile({
      audioHandle: null,
      picker,
      suggestedName: "track_UFO.csv",
      content: "csv-content",
      fileType,
      downloadFallback,
    })).resolves.toEqual({ kind: "download", fileName: "track_UFO.csv" });
    expect(downloadFallback).toHaveBeenCalledOnce();
    expect(picker).not.toHaveBeenCalled();
  });

  it("uses the ordinary download fallback when the picker is missing", async () => {
    const downloadFallback = vi.fn();
    await expect(saveExportFile({
      audioHandle: fakeAudioHandle(),
      picker: undefined,
      suggestedName: "track_UFO.csv",
      content: "csv-content",
      fileType,
      downloadFallback,
    })).resolves.toEqual({ kind: "download", fileName: "track_UFO.csv" });
    expect(downloadFallback).toHaveBeenCalledOnce();
  });
});
