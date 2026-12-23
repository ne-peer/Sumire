import { useMemo, useRef, useState } from "react";
import { APP_NAME } from "../appInfo";
import { analyzeAudioFrames } from "../audio/analyze";
import { decodeLocalAudio } from "../audio/decode";
import type { RawAudioAnalysis } from "../audio/types";
import type { MainChannelMode } from "../project/types";

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00.0";
  }
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(1).padStart(4, "0");
  return `${mins}:${secs}`;
}

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawAudio, setRawAudio] = useState<RawAudioAnalysis | null>(null);
  const [mainChannelMode, setMainChannelMode] =
    useState<MainChannelMode>("auto");
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const analysis = useMemo(() => {
    if (!rawAudio) {
      return null;
    }
    return analyzeAudioFrames(rawAudio, { mainChannel: mainChannelMode });
  }, [rawAudio, mainChannelMode]);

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
      setRawAudio(decoded);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "音声ファイルの読み込みに失敗しました。";
      setErrorMessage(message);
      setRawAudio(null);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">{APP_NAME}</h1>
        <p className="app-subtitle">
          ローカル音声ファイルから UFOTW 用 UFOSA 互換 CSV を生成するツール（Stage 3: 音声読み込み・解析）
        </p>
      </header>

      <main className="app-main">
        <section
          className={`drop-zone${isDragging ? " drop-zone--active" : ""}`}
          aria-label="ローカル音声ファイル読み込み"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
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

            <label className="channel-select">
              <span>主チャンネル:</span>
              <select
                value={mainChannelMode}
                onChange={(e) =>
                  setMainChannelMode(e.target.value as MainChannelMode)
                }
              >
                <option value="auto">auto（自動選択）</option>
                <option value="left">left（左）</option>
                <option value="right">right（右）</option>
              </select>
            </label>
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

        {analysis && (
          <section className="placeholder-card" aria-label="音声解析サマリー">
            <h2>解析サマリー</h2>
            <dl className="summary-grid">
              <div>
                <dt>ファイル名</dt>
                <dd>{analysis.fileName}</dd>
              </div>
              <div>
                <dt>再生時間</dt>
                <dd>{formatDuration(analysis.durationSec)}</dd>
              </div>
              <div>
                <dt>サンプルレート / ch</dt>
                <dd>
                  {analysis.sampleRate} Hz / {analysis.channelCount} ch
                </dd>
              </div>
              <div>
                <dt>デコーダー</dt>
                <dd>
                  {analysis.decoder === "wav-chunked"
                    ? "WAV チャンク解析 (PCM非保持)"
                    : "Web Audio API"}
                </dd>
              </div>
              <div>
                <dt>選択された主チャンネル</dt>
                <dd>
                  {analysis.selectedMainChannel}（設定: {analysis.mainChannelMode}）
                </dd>
              </div>
              <div>
                <dt>100ms フレーム数</dt>
                <dd>{analysis.frames.length.toLocaleString()}</dd>
              </div>
              <div>
                <dt>有声率 (Voice Active)</dt>
                <dd>{formatPercent(analysis.voiceActiveRatio)}</dd>
              </div>
              <div>
                <dt>推定ノイズフロア</dt>
                <dd>{analysis.noiseFloorDb.toFixed(1)} dB</dd>
              </div>
              <div>
                <dt>盛り上がり度 (平均 / 最大)</dt>
                <dd>
                  {analysis.meanExcitement.toFixed(2)} /{" "}
                  {analysis.maxExcitement.toFixed(2)}
                </dd>
              </div>
              <div>
                <dt>左ch (有声率 / 平均RMS)</dt>
                <dd>
                  {formatPercent(analysis.leftSummary.activeRatio)} /{" "}
                  {analysis.leftSummary.rmsMean.toFixed(4)}
                </dd>
              </div>
              <div>
                <dt>右ch (有声率 / 平均RMS)</dt>
                <dd>
                  {formatPercent(analysis.rightSummary.activeRatio)} /{" "}
                  {analysis.rightSummary.rmsMean.toFixed(4)}
                </dd>
              </div>
            </dl>
          </section>
        )}

        <div className="stage-note">
          次のステージ: Stage 4 — Motion generation（モーション生成アルゴリズム）
        </div>
      </main>
    </div>
  );
}
