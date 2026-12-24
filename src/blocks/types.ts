/**
 * Origin of a block's definition or last structural edit.
 */
export type BlockSource = "default" | "manual" | "context-assist";

/**
 * A contiguous time segment with a movement role.
 */
export interface Block {
  id: string;
  definitionId: string;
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
  definitionId: string;
  confidence: number;
  reason: string;
  source: "context-assist";
}

