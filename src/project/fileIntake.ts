export type IntakeFileKind = "audio" | "project" | "unsupported";

export interface IntakeFileLike {
  name: string;
  type: string;
}

export type FileIntakeDecision =
  | { kind: "audio"; file: IntakeFileLike }
  | { kind: "project"; file: IntakeFileLike }
  | { kind: "mixed"; audio: IntakeFileLike; project: IntakeFileLike }
  | { kind: "unsupported"; files: IntakeFileLike[]; message: string }
  | { kind: "ambiguous"; message: string };

const AUDIO_EXTENSIONS = [
  ".wav",
  ".mp3",
  ".flac",
  ".m4a",
  ".ogg",
  ".aac",
  ".opus",
] as const;

export function classifyIntakeFile(file: IntakeFileLike): IntakeFileKind {
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();

  if (name.endsWith(".json") || name.endsWith(".ufocsv.json") ||
      mime === "application/json") {
    return "project";
  }

  if (mime.startsWith("audio/") ||
      AUDIO_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "audio";
  }

  return "unsupported";
}

export function supportedIntakeDescription(): string {
  return "対応音声（WAV、MP3、FLAC、M4A、OGG、AAC、Opus）またはプロジェクトJSON（.json / .ufocsv.json）";
}

export function decideFileIntake(files: readonly IntakeFileLike[]): FileIntakeDecision {
  if (files.length === 0) {
    return {
      kind: "unsupported",
      files: [],
      message: "読み込むファイルがありません。",
    };
  }

  const audioFiles: IntakeFileLike[] = [];
  const projectFiles: IntakeFileLike[] = [];
  const unsupportedFiles: IntakeFileLike[] = [];

  for (const file of files) {
    const kind = classifyIntakeFile(file);
    if (kind === "audio") audioFiles.push(file);
    else if (kind === "project") projectFiles.push(file);
    else unsupportedFiles.push(file);
  }

  if (unsupportedFiles.length > 0) {
    return {
      kind: "unsupported",
      files: unsupportedFiles,
      message: `対応していないファイルがあります。${supportedIntakeDescription()}を選択してください。`,
    };
  }

  if (audioFiles.length > 1 || projectFiles.length > 1) {
    return {
      kind: "ambiguous",
      message: "一度に読み込める音声ファイルは1件、プロジェクトJSONは1件です。",
    };
  }

  if (audioFiles.length === 1 && projectFiles.length === 1) {
    return { kind: "mixed", audio: audioFiles[0], project: projectFiles[0] };
  }
  if (audioFiles.length === 1) {
    return { kind: "audio", file: audioFiles[0] };
  }
  if (projectFiles.length === 1) {
    return { kind: "project", file: projectFiles[0] };
  }

  return {
    kind: "unsupported",
    files: [...files],
    message: `対応していないファイルです。${supportedIntakeDescription()}を選択してください。`,
  };
}
