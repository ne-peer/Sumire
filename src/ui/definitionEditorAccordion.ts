import { createDefaultBlocks } from "../blocks/defaultBlocks";
import type { Block } from "../blocks/types";

export const DEFINITION_EDITOR_EXPANDED_STORAGE_KEY =
  "sumire.definition-editor-expanded.v1";

export interface AccordionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadDefinitionEditorExpanded(
  storage?: AccordionStorage,
): boolean {
  try {
    return (storage ?? window.localStorage)
      .getItem(DEFINITION_EDITOR_EXPANDED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function persistDefinitionEditorExpanded(
  expanded: boolean,
  storage?: AccordionStorage,
): void {
  try {
    (storage ?? window.localStorage)
      .setItem(DEFINITION_EDITOR_EXPANDED_STORAGE_KEY, String(expanded));
  } catch {
    // Accordion state is optional when browser storage is unavailable.
  }
}

export function getRandomPlacementButtonVisibility(expanded: boolean): {
  heading: boolean;
  inner: boolean;
} {
  return { heading: !expanded, inner: expanded };
}

export function matchesInitialDefinitionLayout(
  placements: readonly Block[],
  durationSec: number,
): boolean {
  const initial = createDefaultBlocks(durationSec);
  return initial.length === 6 &&
    placements.length === initial.length &&
    initial.every((block, index) =>
      placements[index].definitionId === block.definitionId &&
      placements[index].startSec === block.startSec &&
      placements[index].endSec === block.endSec
    );
}

export function shouldConfirmPlacementReplacement(
  placements: readonly Block[],
  durationSec: number,
): boolean {
  return !matchesInitialDefinitionLayout(placements, durationSec);
}
