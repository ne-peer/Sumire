import { useEffect, useMemo, useRef, useState } from "react";
import { APP_VERSION } from "../appInfo";
import { analyzeAudioFrames } from "../audio/analyze";
import { decodeLocalAudio } from "../audio/decode";
import type { RawAudioAnalysis } from "../audio/types";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import {
  convertRangeToStop,
  deleteBlock,
  mergeAdjacentBlocks,
  resizeBlockBoundary,
  splitBlock,
  validateBlocks,
} from "../blocks/editBlocks";
import type { Block } from "../blocks/types";
import {
  createRandomPlacements,
  createUserDefinition,
  duplicateBlockDefinition,
  forceDeleteBlockDefinition,
  getUsedDefinitions,
  parseBlockSettingsFile,
  replaceMissingPlacementsWithStop,
  reorderBlockDefinitions,
  cloneBuiltInDefinitions,
  serializeBlockSettingsFile,
  resetBuiltInDefinition,
  type BlockDefinition,
  updateBlockDefinition,
} from "../blocks/definitions";
import { generateMotion } from "../motion/renderMotion";
import { prepareCsvExport } from "../csv/exportMotion";
import {
  DEFAULT_SETTINGS,
  parsePersistedGeneratorSettings,
  validateGeneratorSettings,
  type AnalysisSource,
  type GeneratorSettings,
  type ProjectData,
} from "../project/types";
import { parseProjectJson, serializeProject } from "../project/serializeProject";
import {
  decideFileIntake,
  getAudioFileHandle,
  type FileHandleAssociation,
  classifyIntakeFile,
} from "../project/fileIntake";
import {
  createExportFileNames,
  isPickerCancellation,
  saveExportFile,
} from "../project/exportFile";
import { lookupMotionState } from "../motion/playback";
import {
  convertReferenceToBlocks,
  lookupReferenceState,
  parseReferenceCsv,
  type ReferenceCsvResult,
} from "../csv/referenceCsv";
import { BlockLane } from "./BlockLane";
import { formatPercent, formatTime } from "./format";
import { SettingsPanel } from "./SettingsPanel";
import { DefinitionEditor } from "./DefinitionEditor";
import {
  loadDefinitionEditorExpanded,
  persistDefinitionEditorExpanded,
  shouldConfirmPlacementReplacement,
} from "./definitionEditorAccordion";
import { StatsPanel } from "./StatsPanel";
import { Waveform, type TimeRange } from "./Waveform";

const MAX_UNDO_STEPS = 50;
const MOTION_DEBOUNCE_MS = 100;
const SETTINGS_STORAGE_KEY = "sumire.generator-settings.v1";
const BLOCK_DEFINITIONS_STORAGE_KEY = "sumire.block-definitions.v1";

function loadPersistedBlockDefinitions(): BlockDefinition[] {
  try {
    const raw = localStorage.getItem(BLOCK_DEFINITIONS_STORAGE_KEY);
    if (!raw) return cloneBuiltInDefinitions();
    const parsed = parseBlockSettingsFile(raw);
    return parsed.data?.definitions ?? cloneBuiltInDefinitions();
  } catch {
    return cloneBuiltInDefinitions();
  }
}

function loadPersistedSettings(): GeneratorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return parsePersistedGeneratorSettings(raw) ?? DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function analysisSourceLabel(source: AnalysisSource): string {
  if (source === "combined") return "合成値（左右両方）";
  return source === "left" ? "左のみ" : "右のみ";
}

function downloadText(fileName: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function isFileSystemFileHandle(
  handle: FileSystemHandle | null,
): handle is FileSystemFileHandle {
  return handle !== null &&
    handle.kind === "file" &&
    "getFile" in handle &&
    typeof handle.getFile === "function" &&
    "createWritable" in handle &&
    typeof handle.createWritable === "function";
}

function isSupportedAudioFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  return (
    mime.startsWith("audio/") ||
    [".wav", ".mp3", ".flac", ".m4a", ".ogg", ".aac", ".opus"].some(
      (ext) => name.endsWith(ext),
    )
  );
}

function blocksEqual(left: readonly Block[], right: readonly Block[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((block, index) => {
    const other = right[index];
    return (
      block.id === other.id &&
      block.definitionId === other.definitionId &&
      block.startSec === other.startSec &&
      block.endSec === other.endSec &&
      block.source === other.source &&
      block.confidence === other.confidence &&
      block.note === other.note
    );
  });
}

export function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileHandleRef = useRef<FileSystemFileHandle | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);
  const referenceInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<HTMLAudioElement | null>(null);
  const mediaUrlRef = useRef<string | null>(null);
  const playheadUpdateRef = useRef(0);
  const dragStartBlocksRef = useRef<Block[] | null>(null);
  const boundaryDragMovedRef = useRef(false);
  const randomPlacementRevisionRef = useRef(1);

  const [rawAudio, setRawAudio] = useState<RawAudioAnalysis | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [blockDefinitions, setBlockDefinitions] = useState<BlockDefinition[]>(
    loadPersistedBlockDefinitions,
  );
  const [pastBlocks, setPastBlocks] = useState<Block[][]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selection, setSelection] = useState<TimeRange | null>(null);
  const [settings, setSettings] = useState<GeneratorSettings>(loadPersistedSettings);
  const [definitionEditorExpanded, setDefinitionEditorExpanded] = useState(
    loadDefinitionEditorExpanded,
  );
  const [pendingProject, setPendingProject] = useState<ProjectData | null>(null);
  const [pendingReference, setPendingReference] = useState<ReferenceCsvResult | null>(null);
  const [pendingReferenceText, setPendingReferenceText] = useState<string | null>(null);
  const [pendingReferenceName, setPendingReferenceName] = useState("reference.csv");
  const [reference, setReference] = useState<ReferenceCsvResult | null>(null);
  const [referenceConverted, setReferenceConverted] = useState(false);
  const [simulationSource, setSimulationSource] = useState<"generated" | "reference">("generated");
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [rangeLoopEnabled, setRangeLoopEnabled] = useState(false);
  const [playbackUnavailable, setPlaybackUnavailable] = useState(false);
  const [viewportResumeKey, setViewportResumeKey] = useState(0);
  const [audioLoadRevision, setAudioLoadRevision] = useState(0);

  // Debounced inputs for motion regeneration so dragging/typing stays responsive on long tracks
  const [motionInputs, setMotionInputs] = useState<{
    blocks: Block[];
    settings: GeneratorSettings;
  }>({ blocks: [], settings: DEFAULT_SETTINGS });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMotionInputs({ blocks, settings });
    }, MOTION_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [blocks, settings]);

  const analysis = useMemo(() => {
    if (!rawAudio) {
      return null;
    }
    return analyzeAudioFrames(rawAudio, {
      analysisSource: settings.analysisSource,
      silenceThresholdDb: settings.silenceThresholdDb,
    });
  }, [
    rawAudio,
    settings.analysisSource,
    settings.silenceThresholdDb,
  ]);

  const motion = useMemo(() => {
    if (!analysis) {
      return null;
    }
    return generateMotion({
      frames: analysis.frames,
      blocks: motionInputs.blocks,
      definitions: blockDefinitions,
      settings: motionInputs.settings,
      durationSec: analysis.durationSec,
    });
  }, [analysis, motionInputs.blocks, motionInputs.settings, blockDefinitions]);

  const currentMotion = useMemo(() => {
    if (simulationSource === "reference" && reference) {
      const state = lookupReferenceState(reference, playbackTime);
      return {
        speed: state.speed,
        direction: state.direction,
        signedSpeed: state.signedSpeed,
        block: null,
        restReason: "none" as const,
        isStopped: state.isStopped,
      };
    }
    if (!motion) return null;
    return lookupMotionState(motion.frameTrace, blocks, playbackTime);
  }, [motion, blocks, playbackTime, reference, simulationSource]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Persistence is optional; the current session remains usable.
    }
  }, [settings]);

  useEffect(() => {
    persistDefinitionEditorExpanded(definitionEditorExpanded);
  }, [definitionEditorExpanded]);

  useEffect(() => {
    try {
      localStorage.setItem(
        BLOCK_DEFINITIONS_STORAGE_KEY,
        JSON.stringify({ version: 1, definitions: blockDefinitions }),
      );
    } catch {
      // Persistence is optional; the current session remains usable.
    }
  }, [blockDefinitions]);

  useEffect(() => {
    return () => {
      if (mediaUrlRef.current) {
        URL.revokeObjectURL(mediaUrlRef.current);
        mediaUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const update = () => {
      const media = mediaRef.current;
      if (media) {
        const nextTime = media.currentTime;
        if (
          rangeLoopEnabled &&
          selection &&
          selection.endSec > selection.startSec &&
          nextTime >= selection.endSec
        ) {
          media.currentTime = selection.startSec;
          setPlaybackTime(selection.startSec);
        } else if (performance.now() - playheadUpdateRef.current >= 80) {
          playheadUpdateRef.current = performance.now();
          setPlaybackTime(nextTime);
        }
      }
      raf = window.requestAnimationFrame(update);
    };
    raf = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(raf);
  }, [isPlaying, rangeLoopEnabled, selection]);

  const pushUndo = (snapshot: Block[]) => {
    setPastBlocks((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), snapshot]);
  };

  const applyBlockEdit = (nextBlocks: Block[]) => {
    if (blocksEqual(nextBlocks, blocks)) {
      return;
    }
    pushUndo(blocks);
    setBlocks(nextBlocks);
    if (
      selectedBlockId &&
      !nextBlocks.some((b) => b.id === selectedBlockId)
    ) {
      setSelectedBlockId(nextBlocks[0]?.id ?? null);
    }
  };

  const handleUpdateDefinition = (
    definitionId: string,
    patch: Partial<Omit<BlockDefinition, "id" | "builtIn">>,
  ) => {
    setBlockDefinitions((current) =>
      updateBlockDefinition(current, definitionId, patch),
    );
  };

  const handleCreateDefinition = () => {
    setBlockDefinitions((current) => createUserDefinition(current));
  };

  const handleDuplicateDefinition = (definitionId: string) => {
    setBlockDefinitions((current) =>
      duplicateBlockDefinition(current, definitionId),
    );
  };

  const handleDeleteDefinition = (definitionId: string) => {
    const target = blockDefinitions.find((definition) => definition.id === definitionId);
    if (!target || target.builtIn) return;
    const usedCount = blocks.filter((block) => block.definitionId === definitionId).length;
    const confirmed = window.confirm(
      usedCount > 0
        ? `この定義は現在の配置で ${usedCount} 件使用されています。削除すると該当配置を停止ブロックへ置き換えます。続行しますか？`
        : "この定義を削除しますか？",
    );
    if (!confirmed) return;
    const result = forceDeleteBlockDefinition(
      blockDefinitions,
      blocks,
      definitionId,
    );
    pushUndo(blocks);
    setBlockDefinitions(result.definitions);
    setBlocks(result.placements);
    setSelectedBlockId(result.placements[0]?.id ?? null);
  };

  const handleReorderDefinition = (fromIndex: number, toIndex: number) => {
    setBlockDefinitions((current) =>
      reorderBlockDefinitions(current, fromIndex, toIndex),
    );
  };

  const handleResetDefinition = (definitionId: string) => {
    setBlockDefinitions((current) =>
      resetBuiltInDefinition(current, definitionId),
    );
  };

  const handleExportDefinitions = () => {
    downloadText(
      "sumire-block-definitions.ufodef.json",
      serializeBlockSettingsFile(blockDefinitions),
      "application/json;charset=utf-8",
    );
  };

  const handleImportDefinitions = (nextDefinitions: BlockDefinition[]) => {
    const validIds = new Set(nextDefinitions.map((definition) => definition.id));
    const missing = blocks.filter((block) =>
      block.definitionId && !validIds.has(block.definitionId),
    );
    const message = missing.length > 0
      ? `この定義ファイルでは ${missing.length} 件の配置が参照先を失います。該当配置を停止ブロックへ置き換えますか？`
      : "現在のブロック定義を、このファイルの内容で完全に置き換えますか？";
    if (!window.confirm(message)) return;
    pushUndo(blocks);
    setBlockDefinitions(nextDefinitions);
    if (missing.length > 0) {
      setBlocks(replaceMissingPlacementsWithStop(blocks, validIds));
    }
  };

  const handleChangeDefinition = (blockId: string, definitionId: string) => {
    if (!blockDefinitions.some((item) => item.id === definitionId)) return;
    applyBlockEdit(blocks.map((block) =>
      block.id === blockId
        ? { ...block, definitionId, source: "manual" as const, confidence: null }
        : block,
    ));
  };

  const handleRandomPlacement = (
    selectedIds: string[],
    minLengthSec: number,
    maxLengthSec: number,
    allowDuplicates: boolean,
  ) => {
    if (!analysis) return;
    if (shouldConfirmPlacementReplacement(blocks, analysis.durationSec) &&
        !window.confirm(
          "現在の全配置をランダム配置で置き換えます。元の配置はUndoで復元できます。続行しますか？",
        )) return;
    const next = createRandomPlacements({
      durationSec: analysis.durationSec,
      minPlacementLengthSec: minLengthSec,
      maxPlacementLengthSec: maxLengthSec,
      selectedDefinitionIds: selectedIds,
      definitions: blockDefinitions,
      allowDuplicates,
      randomSeed: randomPlacementRevisionRef.current++,
    });
    if (next.length === 0) return;
    pushUndo(blocks);
    setBlocks(next);
    setSelectedBlockId(next[0]?.id ?? null);
  };

  const handleUndo = () => {
    setPastBlocks((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setBlocks(previous);
      if (
        selectedBlockId &&
        !previous.some((b) => b.id === selectedBlockId)
      ) {
        setSelectedBlockId(previous[0]?.id ?? null);
      }
      return prev.slice(0, -1);
    });
  };

  async function handleFile(
    file: File | undefined,
    projectOverride: ProjectData | null = null,
    referenceOverride: ReferenceCsvResult | null = null,
    audioFileHandle: FileSystemFileHandle | null = null,
  ) {
    if (!file) {
      return;
    }
    if (!isSupportedAudioFile(file)) {
      setErrorMessage(
        "対応していないファイル形式です。WAV、MP3、FLAC、M4A、OGG、AAC、または Opus を選択してください。",
      );
      return;
    }
    setErrorMessage(null);
    setExportMessage(null);
    setIsLoading(true);
    setProgress(0);

    try {
      const decoded = await decodeLocalAudio(file, {
        onProgress: (p) => setProgress(p),
      });
      let nextSettings = settings;
      let restoredBlocks: Block[] | null = null;

      const projectToRestore = projectOverride ?? pendingProject;
      let referenceToRestore = referenceOverride ?? pendingReference;
      if (!referenceToRestore && pendingReferenceText) {
        const reparsed = parseReferenceCsv(
          pendingReferenceText,
          pendingReferenceName,
          decoded.durationSec,
        );
        if (reparsed.reference) referenceToRestore = reparsed.reference;
      }
      if (projectToRestore) {
        if (Math.abs(projectToRestore.audio.durationSec - decoded.durationSec) > 0.1) {
          throw new Error(
            `プロジェクトの音声時間 (${projectToRestore.audio.durationSec.toFixed(1)}s) と選択したファイル (${decoded.durationSec.toFixed(1)}s) が一致しません。`,
          );
        }
        nextSettings = projectToRestore.settings;
        restoredBlocks = projectToRestore.blocks;
        setBlockDefinitions(projectToRestore.definitions);
      }

      const defaultBlocks = restoredBlocks ?? createDefaultBlocks(decoded.durationSec);
      if (mediaUrlRef.current) {
        URL.revokeObjectURL(mediaUrlRef.current);
      }
      const nextMediaUrl = URL.createObjectURL(file);
      mediaUrlRef.current = nextMediaUrl;
      setPlaybackUrl(nextMediaUrl);
      setPlaybackTime(0);
      setIsPlaying(false);
      setPlaybackUnavailable(false);
      setAudioLoadRevision((revision) => revision + 1);
      setRawAudio(decoded);
      audioFileHandleRef.current = audioFileHandle;
      setBlocks(defaultBlocks);
      setSettings(nextSettings);
      setMotionInputs({ blocks: defaultBlocks, settings: nextSettings });
      setPastBlocks([]);
      setSelectedBlockId(defaultBlocks[0]?.id ?? null);
      setSelection(null);
      setPendingProject(null);
      if (referenceToRestore) setReference(referenceToRestore);
      if (referenceToRestore) setReferenceConverted(false);
      setPendingReference(null);
      setPendingReferenceText(null);
      setExportMessage(
        projectToRestore ? "プロジェクトのブロックと設定を復元しました。" : null,
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "音声ファイルの読み込みに失敗しました。";
      setErrorMessage(
        err instanceof Error && err.message
          ? `音声ファイルの読み込みに失敗しました: ${message}`
          : "音声ファイルの読み込みに失敗しました。",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const handlePreviewBoundaryResize = (
    boundaryIndex: number,
    newTimeSec: number,
  ) => {
    if (dragStartBlocksRef.current === null) {
      dragStartBlocksRef.current = blocks;
    }
    setBlocks((prev) => {
      const next = resizeBlockBoundary(prev, boundaryIndex, newTimeSec);
      if (!blocksEqual(next, prev)) {
        boundaryDragMovedRef.current = true;
      }
      return next;
    });
  };

  const handleCommitBoundaryResize = () => {
    if (dragStartBlocksRef.current !== null && boundaryDragMovedRef.current) {
      const snapshot = dragStartBlocksRef.current;
      pushUndo(snapshot);
    }
    dragStartBlocksRef.current = null;
    boundaryDragMovedRef.current = false;
  };

  const handleConvertSelectionToStop = () => {
    if (!selection || selection.endSec - selection.startSec < 0.1) {
      return;
    }
    const next = convertRangeToStop(
      blocks,
      selection.startSec,
      selection.endSec,
    );
    applyBlockEdit(next);
    setSelection(null);
  };

  const seekTo = (timeSec: number) => {
    if (!analysis) return;
    setViewportResumeKey((key) => key + 1);
    const clamped = Math.max(0, Math.min(analysis.durationSec, timeSec));
    const media = mediaRef.current;
    if (media) media.currentTime = clamped;
    setPlaybackTime(clamped);
  };

  const togglePlayback = async () => {
    const media = mediaRef.current;
    if (!media) return;
    if (media.paused) {
      if (
        rangeLoopEnabled &&
        selection &&
        selection.endSec > selection.startSec &&
        (media.currentTime < selection.startSec || media.currentTime >= selection.endSec)
      ) {
        media.currentTime = selection.startSec;
        setPlaybackTime(selection.startSec);
      }
      try {
        await media.play();
        setIsPlaying(true);
      } catch {
        setPlaybackUnavailable(true);
      }
    } else {
      media.pause();
      setIsPlaying(false);
    }
  };

  const handleSplitAtPlayhead = () => {
    const block = blocks.find(
      (candidate) =>
        playbackTime >= candidate.startSec && playbackTime < candidate.endSec,
    );
    if (!block) return;
    applyBlockEdit(splitBlock(blocks, block.id, playbackTime));
  };

  const handleStopAtPlayhead = () => {
    const range =
      selection && selection.endSec > selection.startSec
        ? selection
        : {
            startSec: Math.max(0, playbackTime - 0.5),
            endSec: analysis
              ? Math.min(analysis.durationSec, playbackTime + 0.5)
              : playbackTime + 0.5,
          };
    if (range.endSec - range.startSec < 0.1) return;
    applyBlockEdit(convertRangeToStop(blocks, range.startSec, range.endSec));
  };

  const handleConvertReference = () => {
    if (!reference || !analysis) return;
    const confirmed = window.confirm(
      "参照CSVの推定ブロックで現在のブロックを置き換えますか？\n元のブロックはUndoで復元できます。参照CSVは比較用に残ります。",
    );
    if (!confirmed) return;
    const converted = convertReferenceToBlocks(reference, analysis.durationSec);
    if (converted.length === 0) return;
    pushUndo(blocks);
    setBlocks(converted);
    setReferenceConverted(true);
    setMotionInputs({ blocks: converted, settings });
    setSelectedBlockId(converted[0]?.id ?? null);
    setSimulationSource("generated");
    setExportMessage("参照CSVをブロックへ変換しました。参照CSVは比較用に残っています。");
  };

  const hasValidSelection =
    selection !== null && selection.endSec - selection.startSec >= 0.1;

  const handleSelectAudio = async () => {
    const picker = window.showOpenFilePicker?.bind(window);
    if (!picker) {
      fileInputRef.current?.click();
      return;
    }

    let handle: FileSystemFileHandle;
    try {
      [handle] = await picker({
        multiple: false,
        types: [{
          description: "Audio files",
          accept: {
            "audio/wav": [".wav"],
            "audio/mpeg": [".mp3"],
            "audio/flac": [".flac"],
            "audio/mp4": [".m4a"],
            "audio/ogg": [".ogg"],
            "audio/aac": [".aac"],
            "audio/opus": [".opus"],
          },
        }],
      });
    } catch (error) {
      if (!isPickerCancellation(error)) fileInputRef.current?.click();
      return;
    }
    if (!handle) return;

    let file: File;
    try {
      file = await handle.getFile();
    } catch {
      fileInputRef.current?.click();
      return;
    }
    await handleFile(file, null, null, handle);
  };

  const beginExportSave = (
    kind: "csv" | "project",
    suggestedName: string,
    content: string,
    mimeType: string,
    extensions: string[],
  ) => {
    void saveExportFile({
      audioHandle: audioFileHandleRef.current,
      picker: window.showSaveFilePicker?.bind(window),
      suggestedName,
      content,
      fileType: {
        description: kind === "csv" ? "CSV file" : "Sumire project",
        accept: { [mimeType]: extensions },
      },
      downloadFallback: () => downloadText(
        suggestedName,
        content,
        `${mimeType};charset=utf-8`,
      ),
    }).then((result) => {
      if (result.kind === "cancelled") return;
      setExportMessage(
        `${kind === "csv" ? "CSV" : "プロジェクト"}を出力しました: ${result.fileName}`,
      );
    }).catch((error: unknown) => {
      if (isPickerCancellation(error)) return;
      setExportMessage(
        `${kind === "csv" ? "CSV" : "プロジェクト"}の保存に失敗しました。アクセス権限と保存先を確認してください。`,
      );
    });
  };

  const handleExportCsv = () => {
    setExportMessage(null);
    if (!analysis) {
      setExportMessage("CSVを書き出す前に音声ファイルを読み込んでください。");
      return;
    }
    const prepared = prepareCsvExport({
      analysis,
      blocks,
      settings,
      definitions: blockDefinitions,
    });
    if (!prepared.csvText) {
      setExportMessage(prepared.errors.join("\n"));
      return;
    }

    const names = createExportFileNames(
      analysis.fileName,
      settings.outputSuffix,
      settings.appendExportTimestamp,
    );
    beginExportSave(
      "csv",
      names.csv,
      prepared.csvText,
      "text/csv",
      [".csv"],
    );
  };

  const handleExportProject = () => {
    setExportMessage(null);
    if (!analysis) {
      setExportMessage("プロジェクトを書き出す前に音声ファイルを読み込んでください。");
      return;
    }
    const blockErrors = validateBlocks(blocks, analysis.durationSec);
    const settingsErrors = validateGeneratorSettings(settings);
    if (blockErrors.length > 0 || settingsErrors.length > 0) {
      setExportMessage(
        ["プロジェクトを出力できません。", ...blockErrors, ...settingsErrors].join("\n"),
      );
      return;
    }
    const project: ProjectData = {
      version: 2,
      audio: {
        fileName: analysis.fileName,
        durationSec: analysis.durationSec,
      },
      blocks,
      definitions: getUsedDefinitions(blocks, blockDefinitions),
      settings,
    };
    const text = serializeProject(project);
    const names = createExportFileNames(
      analysis.fileName,
      settings.outputSuffix,
      settings.appendExportTimestamp,
    );
    beginExportSave(
      "project",
      names.project,
      text,
      "application/json",
      [".json", ".ufocsv.json"],
    );
  };

  const handleImportProject = async (file: File | undefined) => {
    if (!file) return;
    setExportMessage(null);

    if (!file.name.toLowerCase().endsWith(".json")) {
      setExportMessage("プロジェクトファイルは .json または .ufocsv.json を選択してください。");
      return;
    }

    try {
      const parsed = parseProjectJson(await file.text());
      if (!parsed.project) {
        setExportMessage(
          ["プロジェクトの読み込みに失敗しました。", ...parsed.errors].join("\n"),
        );
        return;
      }

      if (analysis) {
        if (Math.abs(parsed.project.audio.durationSec - analysis.durationSec) > 0.1) {
          setExportMessage(
            `プロジェクトの音声時間 (${parsed.project.audio.durationSec.toFixed(1)}s) と現在の音声 (${analysis.durationSec.toFixed(1)}s) が一致しません。`,
          );
          return;
        }
        setBlocks(parsed.project.blocks);
        setBlockDefinitions(parsed.project.definitions);
        setSettings(parsed.project.settings);
        setMotionInputs({
          blocks: parsed.project.blocks,
          settings: parsed.project.settings,
        });
        setPastBlocks([]);
        setSelectedBlockId(parsed.project.blocks[0]?.id ?? null);
        setSelection(null);
        setPendingProject(null);
        setExportMessage("プロジェクトのブロックと設定を復元しました。");
      } else {
        setPendingProject(parsed.project);
        setSettings(parsed.project.settings);
        setExportMessage(
          `プロジェクトを読み込みました。対応する音声ファイル「${parsed.project.audio.fileName}」を選択するとブロックと設定を復元します。`,
        );
      }
    } catch {
      setExportMessage("プロジェクトファイルの読み込みに失敗しました。");
    }
  };

  const handleReferenceFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setExportMessage(null);
    try {
      const parsed = parseReferenceCsv(
        await file.text(),
        file.name,
        analysis?.durationSec ?? 0,
      );
      if (!parsed.reference) {
        setErrorMessage(
          ["参照CSVの読み込みに失敗しました。", ...parsed.errors].join("\n"),
        );
        return;
      }
      setReference(parsed.reference);
      setReferenceConverted(false);
      if (!analysis) {
        setPendingReference(parsed.reference);
        setPendingReferenceText(await file.text());
        setPendingReferenceName(file.name);
      }
      setSimulationSource("reference");
      setExportMessage(
        [
          `参照CSVを読み込みました: ${file.name}`,
          ...parsed.reference.warnings,
        ].join("\n"),
      );
    } catch {
      setErrorMessage("参照CSVの読み込みに失敗しました。");
    }
  };

  const handleUnifiedFileIntake = async (
    files: readonly File[],
    associations: readonly FileHandleAssociation<File, FileSystemFileHandle>[] = [],
  ) => {
    setErrorMessage(null);
    setExportMessage(null);

    const decision = decideFileIntake(files);
    if (decision.kind === "unsupported") {
      setErrorMessage(decision.message);
      return;
    }
    if (decision.kind === "ambiguous") {
      setErrorMessage(decision.message);
      return;
    }
    const audioFileHandle = getAudioFileHandle(decision, associations);
    if (decision.kind === "project") {
      await handleImportProject(decision.file as File);
      return;
    }
    if (decision.kind === "reference") {
      await handleReferenceFile(decision.file as File);
      return;
    }
    if (decision.kind === "projectReference") {
      await handleImportProject(decision.project as File);
      await handleReferenceFile(decision.reference as File);
      return;
    }
    if (decision.kind === "audio") {
      await handleFile(decision.file as File, null, null, audioFileHandle);
      return;
    }

    try {
      let projectOverride: ProjectData | null = null;
      if (decision.project) {
        const parsed = parseProjectJson(await (decision.project as File).text());
        if (!parsed.project) {
          setErrorMessage(
            ["プロジェクトの読み込みに失敗しました。", ...parsed.errors].join("\n"),
          );
          return;
        }
        projectOverride = parsed.project;
      }

      let referenceOverride: ReferenceCsvResult | null = null;
      if (decision.reference) {
        const parsed = parseReferenceCsv(
          await (decision.reference as File).text(),
          (decision.reference as File).name,
          analysis?.durationSec ?? projectOverride?.audio.durationSec ?? 0,
        );
        if (!parsed.reference) {
          setErrorMessage(
            ["参照CSVの読み込みに失敗しました。", ...parsed.errors].join("\n"),
          );
          return;
        }
        referenceOverride = parsed.reference;
        setReference(parsed.reference);
        setPendingReference(parsed.reference);
      }

      if (projectOverride && !decision.audio) {
        setPendingProject(projectOverride);
      }
      if (decision.audio) {
        await handleFile(
          decision.audio as File,
          projectOverride,
          referenceOverride,
          audioFileHandle,
        );
      } else if (referenceOverride) {
        setExportMessage(
          analysis
            ? "参照CSVを読み込みました。"
            : "参照CSVを読み込みました。対応する音声ファイルを選択すると比較できます。",
        );
      }
    } catch {
      setErrorMessage("ドロップしたファイルの読み込みに失敗しました。");
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <img
            src="/sumire-logo.png"
            className="app-header__logo"
            alt=""
            width="48"
            height="48"
          />
          <div className="app-header__title">
            <h1 className="app-title">
              <span className="app-title__sumire">Sumire</span>
              <span className="app-title__subtitle"> ─ UFOTW CSV Local Generator</span>
            </h1>
            <p className="app-subtitle">
              ローカル音声ファイルから UFOTW 用 UFOSA 互換 CSV を生成するツール
            </p>
            <p className="app-privacy">
              音声ファイルの読み込み、解析、編集、CSV生成はすべてブラウザ内で行われ、音声やプロジェクトデータが外部へ送信されることはありません。
            </p>
          </div>
        </div>
      </header>

      <main className="app-main">
        <section
          className={`drop-zone${isDraggingFile ? " drop-zone--active" : ""}`}
          aria-label="ローカル音声ファイル読み込み"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const entries = Array.from(e.dataTransfer.items).flatMap((item) => {
              const file = item.kind === "file" ? item.getAsFile() : null;
              if (!file) return [];

              let handlePromise: Promise<FileSystemHandle | null> | null = null;
              if (classifyIntakeFile(file) === "audio") {
                const itemWithHandle = item as DataTransferItem & {
                  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
                };
                try {
                  handlePromise = itemWithHandle.getAsFileSystemHandle?.() ?? null;
                } catch {
                  handlePromise = null;
                }
              }
              return [{ file, handlePromise }];
            });
            if (entries.length === 0) {
              void handleUnifiedFileIntake(Array.from(e.dataTransfer.files));
              return;
            }
            const associations = await Promise.all(entries.map(async (entry) => {
              let handle: FileSystemFileHandle | null = null;
              try {
                const candidate = await entry.handlePromise;
                if (isFileSystemFileHandle(candidate)) handle = candidate;
              } catch {
                handle = null;
              }
              return { file: entry.file, handle };
            }));
            void handleUnifiedFileIntake(
              entries.map((entry) => entry.file),
              associations,
            );
          }}
        >
          <p className="drop-zone__title">
            音声ファイルをドラッグ＆ドロップ、またはファイルを選択
          </p>
          <p className="drop-zone__hint">
            WAV（チャンク逐次解析・省メモリ） / MP3 / FLAC / M4A / OGG / AAC / Opus、およびプロジェクトJSONをドロップできます。音声はローカルで処理され外部へ送信されません。
          </p>

          <div className="drop-zone__actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => void handleSelectAudio()}
              disabled={isLoading}
            >
              {isLoading ? "解析中..." : "ファイルを選択"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.flac,.m4a,.ogg"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleFile(file);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              className="secondary-button"
              onClick={() => projectInputRef.current?.click()}
            >
              プロジェクト読込
            </button>
            <input
              ref={projectInputRef}
              type="file"
              accept=".json,.ufocsv.json,application/json"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleImportProject(file);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              className="secondary-button"
              onClick={() => referenceInputRef.current?.click()}
            >
              参照CSV読込
            </button>
            <input
              ref={referenceInputRef}
              type="file"
              accept=".csv,text/csv"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleReferenceFile(file);
                e.target.value = "";
              }}
            />

            {analysis && (
              <span className="loaded-file-meta">
                {analysis.fileName}（{formatTime(analysis.durationSec)} /{" "}
                {analysis.sampleRate} Hz / {analysis.channelCount} ch / 解析:{" "}
                {analysisSourceLabel(analysis.analysisSource)} / 有声率:{" "}
                {formatPercent(analysis.voiceActiveRatio)}）
              </span>
            )}
          </div>

          {isLoading && (
            <p className="status-text" role="status">
              解析中... {Math.round(progress * 100)}%
            </p>
          )}
          {errorMessage && (
            <p className="error-text" role="alert">
              読み込みエラー: {errorMessage}
            </p>
          )}
          {exportMessage && (
            <pre
              className={
                exportMessage.includes("失敗") ||
                exportMessage.includes("できません") ||
                exportMessage.includes("一致") ||
                exportMessage.includes("検証") ||
                exportMessage.includes("不正")
                  ? "export-message export-message--error"
                  : "export-message"
              }
            >
              {exportMessage}
            </pre>
          )}
        </section>

        {analysis && motion && (
          <>
            <DefinitionEditor
              expanded={definitionEditorExpanded}
              onToggleExpanded={() =>
                setDefinitionEditorExpanded((expanded) => !expanded)
              }
              silenceThresholdDb={settings.silenceThresholdDb}
              onSilenceThresholdChange={(silenceThresholdDb) =>
                setSettings((current) => ({ ...current, silenceThresholdDb }))
              }
              definitions={blockDefinitions}
              placements={blocks}
              durationSec={analysis.durationSec}
              onUpdate={handleUpdateDefinition}
              onCreate={handleCreateDefinition}
              onDuplicate={handleDuplicateDefinition}
              onDelete={handleDeleteDefinition}
              onReorder={handleReorderDefinition}
              onReset={handleResetDefinition}
              onImport={handleImportDefinitions}
              onExport={handleExportDefinitions}
              onRandomPlacement={handleRandomPlacement}
            />

            <section className="panel-card" aria-label="波形・ブロックエディター">
              <div className="editor-header">
                <h2>波形・スピード曲線・ブロック編集</h2>
                {hasValidSelection && selection && (
                  <div className="selection-actions">
                    <span className="selection-badge">
                      選択範囲: {formatTime(selection.startSec)} –{" "}
                      {formatTime(selection.endSec)}（
                      {(selection.endSec - selection.startSec).toFixed(1)}s）
                    </span>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={handleConvertSelectionToStop}
                    >
                      選択範囲を停止ブロックに変換
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setSelection(null)}
                    >
                      選択解除
                    </button>
                  </div>
                )}
              </div>

              <section className="playback-panel" aria-label="再生・シミュレーション">
                <audio
                  ref={mediaRef}
                  src={playbackUrl ?? undefined}
                  preload="metadata"
                  onLoadedMetadata={() => setPlaybackUnavailable(false)}
                  onError={() => setPlaybackUnavailable(true)}
                  onTimeUpdate={(event) => {
                    setPlaybackTime(event.currentTarget.currentTime);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onPlay={() => setIsPlaying(true)}
                  onEnded={() => setIsPlaying(false)}
                />
                <div className="playback-controls">
                  <button type="button" className="primary-button" onClick={() => void togglePlayback()} disabled={!playbackUrl}>
                    {isPlaying ? "停止" : "再生"}
                  </button>
                  <button type="button" className="secondary-button" onClick={() => seekTo(playbackTime - 5)} disabled={!playbackUrl}>
                    -5秒
                  </button>
                  <button type="button" className="secondary-button" onClick={() => seekTo(playbackTime + 5)} disabled={!playbackUrl}>
                    +5秒
                  </button>
                  <label className="playback-rate">
                    再生速度
                    <select
                      value={playbackRate}
                      onChange={(event) => {
                        const rate = Number(event.target.value);
                        setPlaybackRate(rate);
                        if (mediaRef.current) mediaRef.current.playbackRate = rate;
                      }}
                    >
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                        <option key={rate} value={rate}>{rate}x</option>
                      ))}
                    </select>
                  </label>
                  <label className="range-loop">
                    <input
                      type="checkbox"
                      checked={rangeLoopEnabled}
                      onChange={(event) => setRangeLoopEnabled(event.target.checked)}
                      disabled={!hasValidSelection}
                    />
                    選択範囲ループ
                  </label>
                </div>
                <input
                  className="playback-seek"
                  type="range"
                  min="0"
                  max={analysis.durationSec}
                  step="0.1"
                  value={Math.min(playbackTime, analysis.durationSec)}
                  onChange={(event) => seekTo(Number(event.target.value))}
                  aria-label="再生位置"
                  disabled={!playbackUrl}
                />
                {playbackUnavailable && (
                  <p className="error-text" role="alert">
                    このブラウザでは音声再生できません。解析・編集・CSV出力は使用できます。
                  </p>
                )}
                {currentMotion && (
                  <div className="motion-status">
                    <div
                      className={`speed-meter${currentMotion.direction === 1 ? " speed-meter--left" : ""}`}
                      aria-label={`現在速度 ${currentMotion.signedSpeed}`}
                    >
                      <span className="speed-meter__center" />
                      <span
                        className="speed-meter__needle"
                        style={{
                          left: `${50 + (currentMotion.signedSpeed / 100) * 45}%`,
                        }}
                      />
                    </div>
                    <dl className="motion-status__details">
                      <div><dt>再生位置</dt><dd>{formatTime(playbackTime)}</dd></div>
                      <div><dt>速度</dt><dd>{currentMotion.signedSpeed > 0 ? "+" : ""}{currentMotion.signedSpeed}</dd></div>
                      <div><dt>方向</dt><dd>{currentMotion.isStopped ? "停止" : currentMotion.direction === 0 ? "時計回り / 右" : "反時計回り / 左"}</dd></div>
                      <div><dt>ブロック</dt><dd>{currentMotion.block
                        ? blockDefinitions.find((definition) =>
                            definition.id === currentMotion.block?.definitionId
                          )?.name ?? "定義なし"
                        : "-"}</dd></div>
                      <div><dt>状態</dt><dd>{currentMotion.isStopped ? (currentMotion.restReason === "stop-block" ? "停止ブロック" : "休憩") : "稼働"}</dd></div>
                    </dl>
                  </div>
                )}
              </section>

              {reference && (
                <section className="reference-panel" aria-label="参照CSV">
                  <div className="reference-panel__header">
                    <div>
                      <h3>参照CSV（読み取り専用）</h3>
                      <p>{reference.fileName} / {reference.rowCount.toLocaleString()} 行</p>
                    </div>
                    <label className="source-toggle">
                      シミュレーション
                      <select
                        value={simulationSource}
                        onChange={(event) =>
                          setSimulationSource(event.target.value as "generated" | "reference")
                        }
                      >
                        <option value="generated">生成結果</option>
                        <option value="reference">参照CSV</option>
                      </select>
                    </label>
                  </div>
                  <dl className="reference-stats">
                    <div><dt>カバー範囲</dt><dd>{formatTime(reference.firstTimeSec)} – {formatTime(reference.lastTimeSec)}</dd></div>
                    <div><dt>稼働率</dt><dd>{formatPercent(reference.activeRatio)}</dd></div>
                    <div><dt>速度 (平均/中央値/最大)</dt><dd>{reference.meanSpeed.toFixed(1)} / {reference.medianSpeed.toFixed(1)} / {reference.maxSpeed}</dd></div>
                    <div><dt>方向反転</dt><dd>{reference.directionFlipCount} 回</dd></div>
                    <div><dt>休憩</dt><dd>{reference.restCount} 回</dd></div>
                  </dl>
                  {reference.warnings.length > 0 && (
                    <ul className="reference-warnings">
                      {reference.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                    </ul>
                  )}
                  <div className="reference-actions">
                    <button type="button" className="primary-button" onClick={handleConvertReference}>
                      Sumireで編集する
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setReference(null);
                        setReferenceConverted(false);
                        setPendingReference(null);
                        setPendingReferenceText(null);
                        setSimulationSource("generated");
                        setExportMessage("参照CSVをクリアしました。");
                      }}
                    >
                      参照CSVをクリア
                    </button>
                  </div>
                </section>
              )}

              <Waveform
                key={audioLoadRevision}
                frames={analysis.frames}
                channelCount={analysis.channelCount}
                frameTrace={motion.frameTrace}
                blocks={blocks}
                definitions={blockDefinitions}
                durationSec={analysis.durationSec}
                selection={selection}
                onSelectionChange={setSelection}
                playheadTime={playbackTime}
                isPlaying={isPlaying}
                viewportResumeKey={viewportResumeKey}
                selectedBlockId={selectedBlockId}
                onSelectBlock={setSelectedBlockId}
                onPreviewBoundaryResize={handlePreviewBoundaryResize}
                onCommitBoundaryResize={handleCommitBoundaryResize}
                onSeek={seekTo}
                referenceEvents={reference?.events}
                referenceConverted={referenceConverted}
              />

              <BlockLane
                blocks={blocks}
                definitions={blockDefinitions}
                selectedBlockId={selectedBlockId}
                canUndo={pastBlocks.length > 0}
                onSelectBlock={setSelectedBlockId}
                onChangeDefinition={handleChangeDefinition}
                onSplitBlock={(blockId: string, splitSec: number) =>
                  applyBlockEdit(splitBlock(blocks, blockId, splitSec))
                }
                onMergeWithNext={(firstIndex: number) =>
                  applyBlockEdit(mergeAdjacentBlocks(blocks, firstIndex))
                }
                onDeleteBlock={(blockId: string) =>
                  applyBlockEdit(deleteBlock(blocks, blockId))
                }
                onUndo={handleUndo}
                onSplitAtPlayhead={handleSplitAtPlayhead}
                onStopAtPlayhead={handleStopAtPlayhead}
              />
            </section>

            <StatsPanel
              stats={motion.stats}
              validation={motion.validation}
              definitions={blockDefinitions}
            />

            <SettingsPanel settings={settings} onChange={setSettings} />

            <section className="panel-card" aria-label="出力・MVP受け入れ">
              <div className="export-header">
                <h2>出力</h2>
                <label className="export-timestamp-setting">
                  <input
                    type="checkbox"
                    checked={settings.appendExportTimestamp}
                    onChange={(event) => setSettings({
                      ...settings,
                      appendExportTimestamp: event.target.checked,
                    })}
                  />
                  ファイル名に日時を付ける
                </label>
                <button
                  type="button"
                  className="primary-button"
                  onClick={handleExportCsv}
                >
                  CSVを書き出す
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleExportProject}
                >
                  プロジェクトを書き出す
                </button>
              </div>

              {exportMessage && (
                <pre className={exportMessage.includes("失敗") || exportMessage.includes("できません") || exportMessage.includes("一致") || exportMessage.includes("検証") || exportMessage.includes("不正") || exportMessage.includes("読み込みに失敗") || exportMessage.includes("対応して") ? "export-message export-message--error" : "export-message"}>
                  {exportMessage}
                </pre>
              )}

              <h3 className="stats-subheading">MVP受け入れチェック</h3>
              <ul className="acceptance-list">
                <li>ローカル読み込み: <strong>対応</strong></li>
                <li>初期配置 20/20/20/20/10/10: <strong>{blocks.length === 6 &&
                  blocks[0].definitionId === "builtin-stop" &&
                  blocks[1].definitionId === "builtin-tease" &&
                  blocks[2].definitionId === "builtin-normal" &&
                  blocks[3].definitionId === "builtin-climax" &&
                  blocks[4].definitionId === "builtin-finish" &&
                  blocks[5].definitionId === "builtin-stop" ? "現在は一致" : "編集済み"}</strong></li>
                <li>ブロック境界・定義・範囲編集: <strong>対応</strong></li>
                <li>数値設定入力: <strong>{validateGeneratorSettings(settings).length === 0 ? "有効" : "警告あり"}</strong></li>
                <li>統計表示: <strong>対応</strong></li>
                <li>CSV検証: <strong>{motion.validation.valid ? "検証済み" : "検証エラー"}</strong></li>
                <li>プロジェクト保存/復元: <strong>対応</strong></li>
                <li>外部アップロード: <strong>なし</strong></li>
              </ul>
            </section>
          </>
        )}

        <div className="stage-note">
          MVP完了 — ローカル編集、CSV出力、プロジェクト保存/読込が利用できます
        </div>
        <footer className="app-footer">
          <span>Sumire v{APP_VERSION}</span>
          <span>Developed by ne_peer</span>
          <span>© 2026 ne_peer</span>
          <a href="https://github.com/ne-peer/Sumire" target="_blank" rel="noreferrer">
            github.com/ne-peer/Sumire
          </a>
        </footer>
      </main>
    </div>
  );
}
