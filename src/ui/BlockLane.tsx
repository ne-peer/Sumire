import { useEffect, useRef, useState } from "react";
import { BLOCK_TYPES, type Block, type BlockType } from "../blocks/types";
import {
  BLOCK_COLORS,
  BLOCK_LABELS,
  BLOCK_SHORT_LABELS,
  BLOCK_TEXT_COLORS,
  formatTime,
} from "./format";
import {
  blockTypeIndex,
  isBlockTypeActivationKey,
  moveBlockTypeIndex,
} from "./blockTypeDropdown";

interface BlockLaneProps {
  blocks: readonly Block[];
  durationSec: number;
  selectedBlockId: string | null;
  canUndo: boolean;
  playheadTime: number;
  onSelectBlock: (id: string) => void;
  onPreviewBoundaryResize: (boundaryIndex: number, newTimeSec: number) => void;
  onCommitBoundaryResize: () => void;
  onChangeBlockType: (blockId: string, newType: BlockType) => void;
  onSplitBlock: (blockId: string, splitSec: number) => void;
  onMergeWithNext: (firstIndex: number) => void;
  onDeleteBlock: (blockId: string) => void;
  onUndo: () => void;
  onSplitAtPlayhead: () => void;
  onStopAtPlayhead: () => void;
}

export function BlockLane({
  blocks,
  durationSec,
  selectedBlockId,
  canUndo,
  playheadTime,
  onSelectBlock,
  onPreviewBoundaryResize,
  onCommitBoundaryResize,
  onChangeBlockType,
  onSplitBlock,
  onMergeWithNext,
  onDeleteBlock,
  onUndo,
  onSplitAtPlayhead,
  onStopAtPlayhead,
}: BlockLaneProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingBoundaryRef = useRef<number | null>(null);
  const blockTypeControlRef = useRef<HTMLDivElement | null>(null);
  const [splitTimeInput, setSplitTimeInput] = useState("");
  const [blockTypeMenuOpen, setBlockTypeMenuOpen] = useState(false);
  const [blockTypeActiveIndex, setBlockTypeActiveIndex] = useState(0);

  const selectedIndex = blocks.findIndex((b) => b.id === selectedBlockId);
  const selectedBlock = selectedIndex >= 0 ? blocks[selectedIndex] : null;

  useEffect(() => {
    if (selectedBlock) {
      setBlockTypeActiveIndex(
        blockTypeIndex(BLOCK_TYPES, selectedBlock.type),
      );
    }
  }, [selectedBlock?.type]);

  useEffect(() => {
    if (!blockTypeMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        blockTypeControlRef.current &&
        !blockTypeControlRef.current.contains(event.target as Node)
      ) {
        setBlockTypeMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [blockTypeMenuOpen]);

  const timeFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el || durationSec <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * durationSec * 10) / 10;
  };

  const handleSplitAtMidpoint = () => {
    if (!selectedBlock) return;
    const mid = (selectedBlock.startSec + selectedBlock.endSec) / 2;
    onSplitBlock(selectedBlock.id, mid);
  };

  const handleSplitAtInput = () => {
    if (!selectedBlock) return;
    const parsed = Number(splitTimeInput);
    if (!Number.isFinite(parsed)) return;
    onSplitBlock(selectedBlock.id, parsed);
    setSplitTimeInput("");
  };

  return (
    <div className="block-lane-wrapper">
      <div
        ref={trackRef}
        className="block-lane"
        role="group"
        aria-label="ブロックレーン"
      >
        {blocks.map((block, index) => {
          const leftPct =
            durationSec > 0 ? (block.startSec / durationSec) * 100 : 0;
          const widthPct =
            durationSec > 0
              ? ((block.endSec - block.startSec) / durationSec) * 100
              : 100;
          const isSelected = block.id === selectedBlockId;

          return (
            <div key={block.id}>
              <button
                type="button"
                className={`block-segment${isSelected ? " block-segment--selected" : ""}`}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: BLOCK_COLORS[block.type],
                  color: BLOCK_TEXT_COLORS[block.type],
                }}
                title={`${BLOCK_LABELS[block.type]}: ${formatTime(block.startSec)} – ${formatTime(block.endSec)}`}
                onClick={() => onSelectBlock(block.id)}
              >
                {widthPct >= 6 ? (
                  <span className="block-segment__label">
                    {BLOCK_SHORT_LABELS[block.type]}
                  </span>
                ) : null}
              </button>

              {index < blocks.length - 1 && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`境界 ${formatTime(block.endSec)} をドラッグして移動`}
                  className="block-handle"
                  style={{
                    left: `${
                      durationSec > 0 ? (block.endSec / durationSec) * 100 : 0
                    }%`,
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    draggingBoundaryRef.current = index;
                  }}
                  onPointerMove={(e) => {
                    if (draggingBoundaryRef.current !== index) return;
                    onPreviewBoundaryResize(index, timeFromClientX(e.clientX));
                  }}
                  onPointerUp={(e) => {
                    if (draggingBoundaryRef.current !== index) return;
                    draggingBoundaryRef.current = null;
                    e.currentTarget.releasePointerCapture(e.pointerId);
                    onCommitBoundaryResize();
                  }}
                  onPointerCancel={() => {
                    if (draggingBoundaryRef.current !== index) return;
                    draggingBoundaryRef.current = null;
                    onCommitBoundaryResize();
                  }}
                />
              )}
            </div>
          );
        })}
        {playheadTime >= 0 && durationSec > 0 && (
          <div
            className="block-lane__playhead"
            style={{ left: `${(playheadTime / durationSec) * 100}%` }}
            aria-hidden="true"
          />
        )}
      </div>

      <div className="block-toolbar">
        <div className="block-toolbar__group">
          <button type="button" className="secondary-button" onClick={onSplitAtPlayhead}>
            再生位置で分割
          </button>
          <button type="button" className="secondary-button" onClick={onStopAtPlayhead}>
            再生位置を停止
          </button>
        </div>

        {selectedBlock ? (
          <div className="block-toolbar__group">
            <span
              className="selected-block-badge"
              style={{
                backgroundColor: BLOCK_COLORS[selectedBlock.type],
                color: BLOCK_TEXT_COLORS[selectedBlock.type],
              }}
            >
              選択中: {formatTime(selectedBlock.startSec)} –{" "}
              {formatTime(selectedBlock.endSec)}
            </span>

            <div className="block-type-control" ref={blockTypeControlRef}>
              <button
                type="button"
                className="block-type-control__button"
                role="combobox"
                aria-label="ブロック種別"
                aria-haspopup="listbox"
                aria-expanded={blockTypeMenuOpen}
                aria-controls="block-type-listbox"
                onClick={() => setBlockTypeMenuOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setBlockTypeMenuOpen(false);
                    return;
                  }
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const arrowKey = event.key;
                    setBlockTypeMenuOpen(true);
                    setBlockTypeActiveIndex((current) =>
                      moveBlockTypeIndex(
                        current,
                        arrowKey,
                        BLOCK_TYPES.length,
                      ),
                    );
                    return;
                  }
                  if (isBlockTypeActivationKey(event.key)) {
                    event.preventDefault();
                    if (blockTypeMenuOpen) {
                      const type = BLOCK_TYPES[blockTypeActiveIndex];
                      onChangeBlockType(selectedBlock.id, type);
                      setBlockTypeMenuOpen(false);
                    } else {
                      setBlockTypeMenuOpen(true);
                    }
                  }
                  if (event.key === "Tab") setBlockTypeMenuOpen(false);
                }}
              >
                <span
                  className="block-type-swatch"
                  style={{ backgroundColor: BLOCK_COLORS[selectedBlock.type] }}
                  aria-hidden="true"
                />
                <span className="block-type-control__label">
                  {BLOCK_LABELS[selectedBlock.type]}
                </span>
                <span className="block-type-control__chevron" aria-hidden="true">
                  ▾
                </span>
              </button>
              {blockTypeMenuOpen && (
                <div
                  id="block-type-listbox"
                  className="block-type-menu"
                  role="listbox"
                  aria-label="ブロック種別"
                >
                  {BLOCK_TYPES.map((type, index) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={type === selectedBlock.type}
                      className={`block-type-option${index === blockTypeActiveIndex ? " block-type-option--active" : ""}`}
                      key={type}
                      onMouseEnter={() => setBlockTypeActiveIndex(index)}
                      onClick={() => {
                        onChangeBlockType(selectedBlock.id, type);
                        setBlockTypeMenuOpen(false);
                      }}
                    >
                      <span
                        className="block-type-swatch"
                        style={{ backgroundColor: BLOCK_COLORS[type] }}
                        aria-hidden="true"
                      />
                      <span>{BLOCK_LABELS[type]}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={handleSplitAtMidpoint}
            >
              中央で分割
            </button>

            <span className="inline-split">
              <input
                type="number"
                step="0.1"
                min={selectedBlock.startSec}
                max={selectedBlock.endSec}
                placeholder="秒"
                aria-label="分割位置 (秒)"
                value={splitTimeInput}
                onChange={(e) => setSplitTimeInput(e.target.value)}
              />
              <button
                type="button"
                className="secondary-button"
                onClick={handleSplitAtInput}
              >
                指定秒で分割
              </button>
            </span>

            <button
              type="button"
              className="secondary-button"
              disabled={selectedIndex >= blocks.length - 1}
              onClick={() => onMergeWithNext(selectedIndex)}
            >
              右と結合
            </button>

            <button
              type="button"
              className="danger-button"
              disabled={blocks.length <= 1}
              onClick={() => onDeleteBlock(selectedBlock.id)}
            >
              削除
            </button>
          </div>
        ) : (
          <span className="block-toolbar__hint">
            ブロックをクリックして種別変更・分割・結合・削除ができます。
          </span>
        )}
        <button
          type="button"
          className="secondary-button block-toolbar__undo"
          disabled={!canUndo}
          onClick={onUndo}
        >
          元に戻す (Undo)
        </button>
      </div>

      <div className="block-table-wrapper">
        <table className="block-table">
          <thead>
            <tr>
              <th>#</th>
              <th>種別</th>
              <th>開始</th>
              <th>終了</th>
              <th>長さ</th>
              <th>由来</th>
            </tr>
          </thead>
          <tbody>
            {blocks.map((block, i) => (
              <tr
                key={block.id}
                className={
                  block.id === selectedBlockId ? "block-table__row--selected" : ""
                }
                onClick={() => onSelectBlock(block.id)}
              >
                <td>{i + 1}</td>
                <td>
                  <span
                    className="color-dot"
                    style={{ backgroundColor: BLOCK_COLORS[block.type] }}
                  />
                  {BLOCK_LABELS[block.type]}
                </td>
                <td>{formatTime(block.startSec)}</td>
                <td>{formatTime(block.endSec)}</td>
                <td>{(block.endSec - block.startSec).toFixed(1)}s</td>
                <td>{block.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
