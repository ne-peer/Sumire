import { useMemo, useState } from "react";
import {
  MAX_BLOCK_DEFINITIONS,
  STOP_DEFINITION_ID,
  canUseRandomPlacement,
  correctRandomPlacementRange,
  parseBlockSettingsFile,
  type BlockDefinition,
  type BlockPattern,
  type BlockDirection,
} from "../blocks/definitions";

interface DefinitionEditorProps {
  definitions: readonly BlockDefinition[];
  placements: readonly import("../blocks/types").Block[];
  durationSec: number;
  onUpdate: (definitionId: string, patch: Partial<Omit<BlockDefinition, "id" | "builtIn">>) => void;
  onCreate: () => void;
  onDuplicate: (definitionId: string) => void;
  onDelete: (definitionId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onImport: (definitions: BlockDefinition[]) => void;
  onExport: () => void;
  onRandomPlacement: (
    selectedIds: string[],
    minLengthSec: number,
    maxLengthSec: number,
    allowDuplicates: boolean,
  ) => void;
}

export function DefinitionEditor({
  definitions,
  placements,
  durationSec,
  onUpdate,
  onCreate,
  onDuplicate,
  onDelete,
  onReorder,
  onImport,
  onExport,
  onRandomPlacement,
}: DefinitionEditorProps) {
  const [selectedId, setSelectedId] = useState(
    definitions.find((definition) => definition.id === STOP_DEFINITION_ID)?.id ?? definitions[0]?.id ?? "",
  );
  const [poolIds, setPoolIds] = useState<string[]>([]);
  const [minPlacementLength, setMinPlacementLength] = useState("5");
  const [maxPlacementLength, setMaxPlacementLength] = useState("20");
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const selected = useMemo(
    () => definitions.find((definition) => definition.id === selectedId) ?? definitions[0],
    [definitions, selectedId],
  );

  if (!selected) return null;

  const update = (patch: Partial<Omit<BlockDefinition, "id" | "builtIn">>) =>
    onUpdate(selected.id, patch);
  const isStop = selected.id === STOP_DEFINITION_ID;
  const usedCount = placements.filter((placement) =>
    placement.definitionId === selected.id,
  ).length;

  const togglePool = (definitionId: string) => {
    setPoolIds((current) =>
      current.includes(definitionId)
        ? current.filter((id) => id !== definitionId)
        : [...current, definitionId],
    );
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseBlockSettingsFile(text);
      if (!parsed.data) {
        setImportError(parsed.errors.join("\n"));
        return;
      }
      onImport(parsed.data.definitions);
    } catch {
      setImportError("ブロック設定ファイルの読み込みに失敗しました。");
    }
  };

  const poolCanRun = canUseRandomPlacement(poolIds);
  const minLength = Number(minPlacementLength);
  const maxLength = Number(maxPlacementLength);

  return (
    <section className="panel-card" aria-label="刺激ブロック定義">
      <h2>刺激ブロック定義</h2>
      <div className="definition-layout">
        <div className="definition-list" role="list" aria-label="ブロック定義一覧">
          {definitions.map((definition, index) => (
            <div
              key={definition.id}
              className={`definition-row${selected.id === definition.id ? " definition-row--selected" : ""}`}
            >
              <button
                type="button"
                className="definition-row__select"
                onClick={() => setSelectedId(definition.id)}
              >
                <span
                  className="block-type-swatch"
                  style={{ backgroundColor: definition.color }}
                  aria-hidden="true"
                />
                <span>{definition.name}</span>
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`${definition.name} を上へ`}
                disabled={index === 0}
                onClick={() => onReorder(index, index - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`${definition.name} を下へ`}
                disabled={index === definitions.length - 1}
                onClick={() => onReorder(index, index + 1)}
              >
                ↓
              </button>
            </div>
          ))}
          {definitions.length < MAX_BLOCK_DEFINITIONS && (
            <button type="button" className="secondary-button" onClick={onCreate}>
              定義を追加
            </button>
          )}
        </div>

        <div className="definition-editor">
          <label>
            名前
            <input
              type="text"
              value={selected.name}
              onChange={(event) => update({ name: event.target.value })}
            />
          </label>
          <label>
            色
            <input
              type="color"
              value={selected.color}
              onChange={(event) => update({ color: event.target.value })}
            />
          </label>

          {isStop ? (
            <p className="definition-readonly">停止定義: 速度は常に 0 固定です。</p>
          ) : (
            <>
              <label>
                パターン
                <select
                  value={selected.pattern}
                  onChange={(event) =>
                    update({ pattern: event.target.value as BlockPattern })
                  }
                >
                  <option value="long_rotation">長回転</option>
                  <option value="fine_reversal">細かい反転</option>
                  <option value="stop_rotation">停止 + 回転</option>
                  <option value="acceleration">加速/減速（片方向）</option>
                  <option value="constant">一定速度（片方向）</option>
                </select>
              </label>

              {selected.pattern === "acceleration" ? (
                <>
                  <label>低速
                    <input type="number" min="1" max="100" value={selected.lowSpeed}
                      onChange={(event) => update({ lowSpeed: Number(event.target.value) })} />
                  </label>
                  <label>高速
                    <input type="number" min="1" max="100" value={selected.highSpeed}
                      onChange={(event) => update({ highSpeed: Number(event.target.value) })} />
                  </label>
                  <label>間隔（秒）
                    <input type="number" min="0.1" step="0.1" value={selected.accelerationIntervalSec}
                      onChange={(event) => update({ accelerationIntervalSec: Number(event.target.value) })} />
                  </label>
                  <label>サイクル数
                    <input type="number" min="1" max="1000" value={selected.accelerationCycleCount}
                      onChange={(event) => update({ accelerationCycleCount: Number(event.target.value) })} />
                  </label>
                  <label>方向
                    <select value={selected.direction}
                      onChange={(event) => update({ direction: event.target.value as BlockDirection })}>
                      <option value="right">右 / 時計回り</option>
                      <option value="left">左 / 反時計回り</option>
                    </select>
                  </label>
                  <label className="definition-checkbox">
                    <input type="checkbox" checked={selected.smoothAcceleration}
                      onChange={(event) => update({ smoothAcceleration: event.target.checked })} />
                    滑らかな加速/減速
                  </label>
                </>
              ) : selected.pattern === "constant" ? (
                <>
                  <label>速度
                    <input type="number" min="1" max="100" value={selected.speed}
                      onChange={(event) => update({ speed: Number(event.target.value) })} />
                  </label>
                  <label>方向
                    <select value={selected.direction}
                      onChange={(event) => update({ direction: event.target.value as BlockDirection })}>
                      <option value="right">右 / 時計回り</option>
                      <option value="left">左 / 反時計回り</option>
                    </select>
                  </label>
                </>
              ) : (
                <label>速度
                  <input type="number" min="1" max="100" value={selected.speed}
                    onChange={(event) => update({ speed: Number(event.target.value) })} />
                </label>
              )}

              {selected.pattern !== "acceleration" && selected.pattern !== "constant" && (
                <label>固定反転間隔（秒・任意）
                  <input type="number" min="0.1" step="0.1"
                    value={selected.fixedReversalIntervalSec ?? ""}
                    disabled={selected.id !== "builtin-finish"}
                    onChange={(event) =>
                      update({
                        fixedReversalIntervalSec:
                          event.target.value === "" ? null : Number(event.target.value),
                      })
                    }
                  />
                </label>
              )}

              <label>休止時間（秒）
                <input type="number" min="0" step="0.1" value={selected.restDurationSec}
                  onChange={(event) => update({ restDurationSec: Number(event.target.value) })} />
              </label>
              <label>休止回数
                <input type="number" min="0" max="1000" value={selected.restCount}
                  onChange={(event) => update({ restCount: Number(event.target.value) })} />
              </label>
              <label className="definition-checkbox">
                <input type="checkbox" checked={selected.silenceMoves}
                  onChange={(event) => update({ silenceMoves: event.target.checked })} />
                無音区間も動作
              </label>
            </>
          )}

          <div className="definition-actions">
            <button type="button" className="secondary-button" onClick={() => onDuplicate(selected.id)}>
              複製
            </button>
            <button
              type="button"
              className="danger-button"
              disabled={selected.builtIn}
              onClick={() => onDelete(selected.id)}
            >
              削除{usedCount > 0 ? `（配置 ${usedCount} 件）` : ""}
            </button>
          </div>
        </div>
      </div>

      <div className="definition-file-actions">
        <button type="button" className="secondary-button" onClick={onExport}>
          定義ファイルを書き出す
        </button>
        <label className="secondary-button definition-import-button">
          定義ファイルを読み込む
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleImport(event.target.files?.[0])}
          />
        </label>
        {importError && <pre className="export-message export-message--error">{importError}</pre>}
      </div>

      <div className="random-placement">
        <h3>ランダム配置</h3>
        <p>対象トラック {formatDuration(durationSec)}（全体を置き換え）</p>
        <div className="definition-pool" aria-label="ランダム配置の定義プール">
          {definitions.map((definition) => (
            <label key={definition.id}>
              <input
                type="checkbox"
                checked={poolIds.includes(definition.id)}
                onChange={() => togglePool(definition.id)}
              />
              <span className="block-type-swatch" style={{ backgroundColor: definition.color }} />
              {definition.name}
            </label>
          ))}
        </div>
        <div className="random-placement__options">
          <label>
            最小配置長（秒）
            <input
              type="number"
              min="1"
              step="1"
              value={minPlacementLength}
              onChange={(event) => {
                setMinPlacementLength(event.target.value);
                const entered = Number(event.target.value);
                if (Number.isInteger(entered) && entered >= 1 &&
                    entered > maxLength) {
                  const corrected = correctRandomPlacementRange(
                    entered,
                    maxLength,
                    "minimum",
                  );
                  setMaxPlacementLength(String(corrected.maxLengthSec));
                }
              }}
            />
          </label>
          <label>
            最大配置長（秒）
            <input
              type="number"
              min="1"
              step="1"
              value={maxPlacementLength}
              onChange={(event) => {
                setMaxPlacementLength(event.target.value);
                const entered = Number(event.target.value);
                if (Number.isInteger(entered) && entered >= 1 &&
                    entered < minLength) {
                  const corrected = correctRandomPlacementRange(
                    minLength,
                    entered,
                    "maximum",
                  );
                  setMinPlacementLength(String(corrected.minLengthSec));
                }
              }}
            />
          </label>
          <label className="definition-checkbox">
            <input
              type="checkbox"
              checked={allowDuplicates}
              onChange={(event) => setAllowDuplicates(event.target.checked)}
            />
            同じ定義の連続を許可
          </label>
          <button
            type="button"
            className="primary-button"
            disabled={
              !poolCanRun ||
              !Number.isInteger(minLength) ||
              !Number.isInteger(maxLength) ||
              minLength < 1 ||
              maxLength < 1
            }
            onClick={() =>
              onRandomPlacement(
                poolIds,
                minLength,
                maxLength,
                allowDuplicates,
              )
            }
          >
            ランダム配置
          </button>
        </div>
        {!poolCanRun && <small>ランダム配置には定義を2件以上選択してください。</small>}
      </div>
    </section>
  );
}

function formatDuration(durationSec: number): string {
  const mins = Math.floor(durationSec / 60);
  const secs = (durationSec % 60).toFixed(1).padStart(4, "0");
  return `${mins}:${secs}`;
}
