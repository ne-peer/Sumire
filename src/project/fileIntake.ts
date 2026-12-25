export type IntakeFileKind = "audio" | "project" | "reference" | "unsupported";

export interface IntakeFileLike {
  name: string;
  type: string;
}

export type FileIntakeDecision =
  | { kind: "audio"; file: IntakeFileLike }
  | { kind: "project"; file: IntakeFileLike }
  | { kind: "reference"; file: IntakeFileLike }
  | { kind: "mixed"; audio: IntakeFileLike; project?: IntakeFileLike; reference?: IntakeFileLike }
  | { kind: "projectReference"; project: IntakeFileLike; reference: IntakeFileLike }
  | { kind: "unsupported"; files: IntakeFileLike[]; message: string }
  | { kind: "ambiguous"; message: string };

export interface FileHandleAssociation<TFile extends IntakeFileLike, THandle> {
  file: TFile;
  handle: THandle | null;
}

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
  if (name.endsWith(".csv") || mime === "text/csv" ||
      mime === "application/vnd.ms-excel") {
    return "reference";
  }

  if (mime.startsWith("audio/") ||
      AUDIO_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "audio";
  }

  return "unsupported";
}

export function supportedIntakeDescription(): string {
  return "対応音声（WAV、MP3、FLAC、M4A、OGG、AAC、Opus）、プロジェクトJSON（.json / .ufocsv.json）、参照CSV（.csv）";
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
  const referenceFiles: IntakeFileLike[] = [];
  const unsupportedFiles: IntakeFileLike[] = [];

  for (const file of files) {
    const kind = classifyIntakeFile(file);
    if (kind === "audio") audioFiles.push(file);
    else if (kind === "project") projectFiles.push(file);
    else if (kind === "reference") referenceFiles.push(file);
    else unsupportedFiles.push(file);
  }

  if (unsupportedFiles.length > 0) {
    return {
      kind: "unsupported",
      files: unsupportedFiles,
      message: `対応していないファイルがあります。${supportedIntakeDescription()}を選択してください。`,
    };
  }

  if (audioFiles.length > 1 ||
      projectFiles.length > 1 ||
      referenceFiles.length > 1) {
    return {
      kind: "ambiguous",
      message: "一度に読み込める音声は1件、プロジェクトJSONは1件、参照CSVは1件です。",
    };
  }
  if (projectFiles.length === 1 && referenceFiles.length === 1 && audioFiles.length === 0) {
    return {
      kind: "projectReference",
      project: projectFiles[0],
      reference: referenceFiles[0],
    };
  }
  if (audioFiles.length === 1 &&
      (projectFiles.length === 1 || referenceFiles.length === 1)) {
    return {
      kind: "mixed",
      audio: audioFiles[0],
      project: projectFiles[0],
      reference: referenceFiles[0],
    };
  }
  if (audioFiles.length === 1 && projectFiles.length === 1) {
    return { kind: "mixed", audio: audioFiles[0], project: projectFiles[0] };
  }
  if (audioFiles.length === 1 && referenceFiles.length === 1) {
    return { kind: "mixed", audio: audioFiles[0], reference: referenceFiles[0] };
  }
  if (audioFiles.length === 1) {
    return { kind: "audio", file: audioFiles[0] };
  }
  if (referenceFiles.length === 1) {
    return { kind: "reference", file: referenceFiles[0] };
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

export function getAudioFileHandle<TFile extends IntakeFileLike, THandle>(
  decision: FileIntakeDecision,
  associations: readonly FileHandleAssociation<TFile, THandle>[],
): THandle | null {
  const audioFile =
    decision.kind === "audio"
      ? decision.file
      : decision.kind === "mixed"
        ? decision.audio
        : null;
  if (!audioFile) return null;
  return associations.find((association) => association.file === audioFile)?.handle ?? null;
}
