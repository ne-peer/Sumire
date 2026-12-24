import { useEffect, useRef, useState } from "react";
import type { Block } from "../blocks/types";
import type { BlockDefinition } from "../blocks/definitions";
import { formatTime, readableTextColor } from "./format";
import { moveDefinitionIndex } from "./definitionDropdown";

interface BlockLaneProps {
  blocks: readonly Block[];
  definitions: readonly BlockDefinition[];
  selectedBlockId: string | null;
  canUndo: boolean;
  onSelectBlock: (id: string) => void;
  onChangeDefinition: (blockId: string, definitionId: string) => void;
  onSplitBlock: (blockId: string, splitSec: number) => void;
  onMergeWithNext: (firstIndex: number) => void;
  onDeleteBlock: (blockId: string) => void;
  onUndo: () => void;
  onSplitAtPlayhead: () => void;
  onStopAtPlayhead: () => void;
}

export function BlockLane({
  blocks,
  definitions,
  selectedBlockId,
  canUndo,
  onSelectBlock,
  onChangeDefinition,
  onSplitBlock,
  onMergeWithNext,
  onDeleteBlock,
  onUndo,
  onSplitAtPlayhead,
  onStopAtPlayhead,
}: BlockLaneProps) {
  const definitionControlRef = useRef<HTMLDivElement | null>(null);
  const [splitTimeInput, setSplitTimeInput] = useState("");
  const [definitionMenuOpen, setDefinitionMenuOpen] = useState(false);
  const [definitionActiveIndex, setDefinitionActiveIndex] = useState(0);

  const selectedIndex = blocks.findIndex((b) => b.id === selectedBlockId);
  const selectedBlock = selectedIndex >= 0 ? blocks[selectedIndex] : null;

  useEffect(() => {
    if (selectedBlock) {
      const index = definitions.findIndex((definition) =>
        definition.id === selectedBlock.definitionId
      );
      setDefinitionActiveIndex(index >= 0 ? index : 0);
    }
  }, [selectedBlock?.definitionId, definitions]);

  useEffect(() => {
    if (!definitionMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        definitionControlRef.current &&
        !definitionControlRef.current.contains(event.target as Node)
      ) {
        setDefinitionMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [definitionMenuOpen]);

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
                backgroundColor:
                  definitions.find((definition) => definition.id === selectedBlock.definitionId)?.color
                  ?? "#9A9A94",
                color: readableTextColor(
                  definitions.find((definition) =>
                    definition.id === selectedBlock.definitionId
                  )?.color ?? "#9A9A94",
                ),
              }}
            >
              選択中: {formatTime(selectedBlock.startSec)} –{" "}
              {formatTime(selectedBlock.endSec)}
            </span>

            <div className="block-type-control" ref={definitionControlRef}>
              <button
                type="button"
                className="block-type-control__button"
                role="combobox"
                aria-label="ブロック定義"
                aria-haspopup="listbox"
                aria-expanded={definitionMenuOpen}
                aria-controls="block-type-listbox"
                onClick={() => setDefinitionMenuOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setDefinitionMenuOpen(false);
                    return;
                  }
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const arrowKey = event.key;
                    setDefinitionMenuOpen(true);
                    setDefinitionActiveIndex((current) =>
                      moveDefinitionIndex(
                        current,
                        arrowKey,
                        definitions.length,
                      ),
                    );
                    return;
                  }
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (definitionMenuOpen) {
                      const definition = definitions[definitionActiveIndex];
                      if (definition) onChangeDefinition(selectedBlock.id, definition.id);
                      setDefinitionMenuOpen(false);
                    } else {
                      setDefinitionMenuOpen(true);
                    }
                  }
                  if (event.key === "Tab") setDefinitionMenuOpen(false);
                }}
              >
                <span
                  className="block-type-swatch"
                  style={{
                    backgroundColor: definitions.find((definition) =>
                      definition.id === selectedBlock.definitionId
                    )?.color ?? "#9A9A94",
                  }}
                  aria-hidden="true"
                />
                <span className="block-type-control__label">
                  {definitions.find((definition) =>
                    definition.id === selectedBlock.definitionId
                  )?.name ?? "定義なし"}
                </span>
                <span className="block-type-control__chevron" aria-hidden="true">
                  ▾
                </span>
              </button>
              {definitionMenuOpen && (
                <div
                  id="block-type-listbox"
                  className="block-type-menu"
                  role="listbox"
                  aria-label="ブロック定義"
                >
                  {definitions.map((definition, index) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={definition.id === selectedBlock.definitionId}
                      className={`block-type-option${index === definitionActiveIndex ? " block-type-option--active" : ""}`}
                      key={definition.id}
                      onMouseEnter={() => setDefinitionActiveIndex(index)}
                      onClick={() => {
                        onChangeDefinition(selectedBlock.id, definition.id);
                        setDefinitionMenuOpen(false);
                      }}
                    >
                      <span
                        className="block-type-swatch"
                        style={{ backgroundColor: definition.color }}
                        aria-hidden="true"
                      />
                      <span>{definition.name}</span>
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
            ブロックをクリックして定義変更・分割・結合・削除ができます。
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
              <th>定義</th>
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
                    style={{
                      backgroundColor: definitions.find((definition) =>
                        definition.id === block.definitionId
                      )?.color ?? "#9A9A94",
                    }}
                  />
                  {definitions.find((definition) =>
                    definition.id === block.definitionId
                  )?.name ?? "定義なし"}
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
