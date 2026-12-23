import { useEffect, useMemo, useRef, useState } from "react";
import { APP_NAME } from "../appInfo";
import { analyzeAudioFrames } from "../audio/analyze";
import { decodeLocalAudio } from "../audio/decode";
import type { RawAudioAnalysis } from "../audio/types";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import {
  changeBlockType,
  convertRangeToStop,
  deleteBlock,
  mergeAdjacentBlocks,
  resizeBlockBoundary,
  splitBlock,
} from "../blocks/editBlocks";
import type { Block, BlockType } from "../blocks/types";
import { generateMotion } from "../motion/renderMotion";
import { DEFAULT_SETTINGS, type GeneratorSettings } from "../project/types";
import { BlockLane } from "./BlockLane";
import { formatPercent, formatTime } from "./format";
import { SettingsPanel } from "./SettingsPanel";
import { StatsPanel } from "./StatsPanel";
import { Waveform, type TimeRange } from "./Waveform";

const MAX_UNDO_STEPS = 50;
const MOTION_DEBOUNCE_MS = 100;

function blocksEqual(left: readonly Block[], right: readonly Block[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((block, index) => {
    const other = right[index];
    return (
      block.id === other.id &&
      block.type === other.type &&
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
  const dragStartBlocksRef = useRef<Block[] | null>(null);
  const boundaryDragMovedRef = useRef(false);

  const [rawAudio, setRawAudio] = useState<RawAudioAnalysis | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [pastBlocks, setPastBlocks] = useState<Block[][]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selection, setSelection] = useState<TimeRange | null>(null);
  const [settings, setSettings] = useState<GeneratorSettings>(DEFAULT_SETTINGS);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      mainChannel: settings.mainChannel,
      silenceThresholdDb: settings.silenceThresholdDb,
      gapHangoverSec: settings.gapHangoverSec,
    });
  }, [
    rawAudio,
    settings.mainChannel,
    settings.silenceThresholdDb,
    settings.gapHangoverSec,
  ]);

  const motion = useMemo(() => {
    if (!analysis) {
      return null;
    }
    return generateMotion({
      frames: analysis.frames,
      blocks: motionInputs.blocks,
      settings: motionInputs.settings,
      durationSec: analysis.durationSec,
    });
  }, [analysis, motionInputs.blocks, motionInputs.settings]);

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

  async function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setErrorMessage(null);
    setIsLoading(true);
    setProgress(0);

    try {
      const decoded = await decodeLocalAudio(file, {
        onProgress: (p) => setProgress(p),
      });
      const defaultBlocks = createDefaultBlocks(decoded.durationSec);
      setRawAudio(decoded);
      setBlocks(defaultBlocks);
      setMotionInputs({ blocks: defaultBlocks, settings });
      setPastBlocks([]);
      setSelectedBlockId(defaultBlocks[0]?.id ?? null);
      setSelection(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "音声ファイルの読み込みに失敗しました。";
      setErrorMessage(message);
      setRawAudio(null);
      setBlocks([]);
      setPastBlocks([]);
      setSelectedBlockId(null);
      setSelection(null);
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

  const hasValidSelection =
    selection !== null && selection.endSec - selection.startSec >= 0.1;

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">{APP_NAME}</h1>
        <p className="app-subtitle">
          ローカル音声ファイルから UFOTW 用 UFOSA 互換 CSV を生成するツール（Stage 5: 波形・ブロック編集）
        </p>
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
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const file = e.dataTransfer.files?.[0];
            void handleFile(file);
          }}
        >
          <p className="drop-zone__title">
            音声ファイルをドラッグ＆ドロップ、またはファイルを選択
          </p>
          <p className="drop-zone__hint">
            WAV（チャンク逐次解析・省メモリ） / MP3 / FLAC / M4A 等。音声はローカルで処理され外部へ送信されません。
          </p>

          <div className="drop-zone__actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => fileInputRef.current?.click()}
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

            {analysis && (
              <span className="loaded-file-meta">
                {analysis.fileName}（{formatTime(analysis.durationSec)} /{" "}
                {analysis.sampleRate} Hz / {analysis.channelCount} ch / 主ch:{" "}
                {analysis.selectedMainChannel} / 有声率:{" "}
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
        </section>

        {analysis && motion && (
          <>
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

              <Waveform
                frames={analysis.frames}
                frameTrace={motion.frameTrace}
                blocks={blocks}
                durationSec={analysis.durationSec}
                selection={selection}
                onSelectionChange={setSelection}
              />

              <BlockLane
                blocks={blocks}
                durationSec={analysis.durationSec}
                selectedBlockId={selectedBlockId}
                canUndo={pastBlocks.length > 0}
                onSelectBlock={setSelectedBlockId}
                onPreviewBoundaryResize={handlePreviewBoundaryResize}
                onCommitBoundaryResize={handleCommitBoundaryResize}
                onChangeBlockType={(blockId: string, newType: BlockType) =>
                  applyBlockEdit(changeBlockType(blocks, blockId, newType))
                }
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
                onResetDefault={() =>
                  applyBlockEdit(createDefaultBlocks(analysis.durationSec))
                }
              />
            </section>

            <StatsPanel stats={motion.stats} validation={motion.validation} />

            <SettingsPanel settings={settings} onChange={setSettings} />
          </>
        )}

        <div className="stage-note">
          次のステージ: Stage 6 — Export, project files, and MVP acceptance（CSV・プロジェクトJSON出力と受け入れ確認）
        </div>
      </main>
    </div>
  );
}
