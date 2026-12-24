/**
 * Block types supported by the UFOTW CSV generator.
 * - `stop`: No movement (speed 0)
 * - `tease`: Slow, restrained movement (guide: 30-45)
 * - `normal`: Standard movement (guide: 40-60)
 * - `finish`: Strong movement for climax/finish sections (guide: 60-80)
 */
export type BlockType = "stop" | "tease" | "normal" | "climax" | "finish";

/**
 * Origin of a block's definition or last structural edit.
 */
export type BlockSource = "default" | "manual" | "context-assist";

/**
 * A contiguous time segment with a movement role.
 */
export interface Block {
  id: string;
  type: BlockType;
  /** Stable Stage 16 definition reference. The type field remains a temporary UI adapter. */
  definitionId?: string;
  startSec: number;
  endSec: number;
  source: BlockSource;
  confidence: number | null;
  note: string;
}

/**
 * Extension-point type for future transcription + LLM context assist.
 * Context assist proposes blocks for user review; it never silently finalizes them.
 */
export interface BlockSuggestion {
  startSec: number;
  endSec: number;
  type: BlockType;
  confidence: number;
  reason: string;
  source: "context-assist";
}

export const BLOCK_TYPES: readonly BlockType[] = [
  "stop",
  "tease",
  "normal",
  "climax",
  "finish",
] as const;

export const DEFAULT_BLOCK_RATIOS = {
  tease: 0.3,
  normal: 0.3,
  finish: 0.4,
} as const;
