export type ExportFileKind = "csv" | "project";

export interface ExportFileNames {
  csv: string;
  project: string;
}

function sanitizeAudioBaseName(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  const baseName = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
  return baseName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_");
}

function formatExportTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function safeOutputSuffix(suffix: string): string {
  const trimmed = suffix.trim();
  if (!trimmed || /[<>:"/\\|?*\u0000-\u001F]/.test(trimmed)) {
    return "_UFO";
  }
  return trimmed;
}

export function createExportFileNames(
  audioFileName: string,
  outputSuffix: string,
  appendTimestamp: boolean,
  date = new Date(),
): ExportFileNames {
  const baseName = sanitizeAudioBaseName(audioFileName);
  const timestamp = appendTimestamp ? `_${formatExportTimestamp(date)}` : "";
  return {
    csv: `${baseName}${safeOutputSuffix(outputSuffix)}${timestamp}.csv`,
    project: `${baseName}${timestamp}.ufocsv.json`,
  };
}

export interface SaveFilePickerOptions {
  startIn: FileSystemFileHandle;
  suggestedName: string;
  types: Array<{
    description: string;
    accept: Record<string, string[]>;
  }>;
}

export interface WritableExportFile {
  write(content: string): Promise<void>;
  close(): Promise<void>;
}

export interface ExportFileHandle {
  readonly name: string;
  createWritable(): Promise<WritableExportFile>;
}

export type SaveFilePicker = (
  options: SaveFilePickerOptions,
) => Promise<ExportFileHandle>;

export type ExportSaveResult =
  | { kind: "saved"; fileName: string }
  | { kind: "download"; fileName: string }
  | { kind: "cancelled" };

export function isPickerCancellation(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function saveExportFile(
  options: {
    audioHandle: FileSystemFileHandle | null;
    picker: SaveFilePicker | undefined;
    suggestedName: string;
    content: string;
    fileType: {
      description: string;
      accept: Record<string, string[]>;
    };
    downloadFallback: () => void;
  },
): Promise<ExportSaveResult> {
  const {
    audioHandle,
    picker,
    suggestedName,
    content,
    fileType,
    downloadFallback,
  } = options;
  if (!audioHandle || !picker) {
    downloadFallback();
    return Promise.resolve({ kind: "download", fileName: suggestedName });
  }

  let fileHandlePromise: Promise<ExportFileHandle>;
  try {
    fileHandlePromise = picker({
      startIn: audioHandle,
      suggestedName,
      types: [fileType],
    });
  } catch (error) {
    if (isPickerCancellation(error)) {
      return Promise.resolve({ kind: "cancelled" });
    }
    return Promise.reject(error);
  }

  return fileHandlePromise
    .then(async (fileHandle) => {
      const writable = await fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return { kind: "saved" as const, fileName: fileHandle.name };
    })
    .catch((error: unknown) => {
      if (isPickerCancellation(error)) return { kind: "cancelled" as const };
      throw error;
    });
}

declare global {
  interface Window {
    showOpenFilePicker?: (options?: {
      multiple?: boolean;
      types?: SaveFilePickerOptions["types"];
    }) => Promise<FileSystemFileHandle[]>;
    showSaveFilePicker?: SaveFilePicker;
  }
}
