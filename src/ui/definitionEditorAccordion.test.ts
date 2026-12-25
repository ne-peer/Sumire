import { describe, expect, it, vi } from "vitest";
import { createDefaultBlocks } from "../blocks/defaultBlocks";
import {
  BUILTIN_BLOCK_DEFINITIONS,
  createRandomPlacements,
} from "../blocks/definitions";
import {
  DEFINITION_EDITOR_EXPANDED_STORAGE_KEY,
  getRandomPlacementButtonVisibility,
  loadDefinitionEditorExpanded,
  matchesInitialDefinitionLayout,
  persistDefinitionEditorExpanded,
  shouldConfirmPlacementReplacement,
  type AccordionStorage,
} from "./definitionEditorAccordion";

function createStorage(initialValue: string | null = null) {
  let value = initialValue;
  const storage: AccordionStorage = {
    getItem: vi.fn(() => value),
    setItem: vi.fn((_key, nextValue) => { value = nextValue; }),
  };
  return { storage, read: () => value };
}

describe("definition editor accordion state", () => {
  it("persists and restores expanded/collapsed state", () => {
    const { storage, read } = createStorage();

    expect(loadDefinitionEditorExpanded(storage)).toBe(false);
    persistDefinitionEditorExpanded(true, storage);
    expect(read()).toBe("true");
    expect(storage.setItem).toHaveBeenCalledWith(
      DEFINITION_EDITOR_EXPANDED_STORAGE_KEY,
      "true",
    );
    expect(loadDefinitionEditorExpanded(storage)).toBe(true);

    persistDefinitionEditorExpanded(false, storage);
    expect(loadDefinitionEditorExpanded(storage)).toBe(false);
  });

  it("falls back to collapsed for invalid or unavailable storage", () => {
    for (const invalidValue of ["", "yes", "1", "null"]) {
      const { storage } = createStorage(invalidValue);
      expect(loadDefinitionEditorExpanded(storage)).toBe(false);
    }

    const unavailable: AccordionStorage = {
      getItem: () => { throw new Error("storage unavailable"); },
      setItem: () => { throw new Error("storage unavailable"); },
    };
    expect(loadDefinitionEditorExpanded(unavailable)).toBe(false);
    expect(() => persistDefinitionEditorExpanded(true, unavailable)).not.toThrow();
  });

  it("shows the heading random button only while collapsed", () => {
    expect(getRandomPlacementButtonVisibility(false)).toEqual({
      heading: true,
      inner: false,
    });
    expect(getRandomPlacementButtonVisibility(true)).toEqual({
      heading: false,
      inner: true,
    });
  });
});

describe("random-placement replacement confirmation", () => {
  it("skips the initial replacement and requires confirmation after random placement", () => {
    const initial = createDefaultBlocks(100);
    expect(shouldConfirmPlacementReplacement(initial, 100)).toBe(false);

    const random = createRandomPlacements({
      durationSec: 100,
      minPlacementLengthSec: 10,
      maxPlacementLengthSec: 10,
      selectedDefinitionIds: ["builtin-tease", "builtin-normal"],
      definitions: [...BUILTIN_BLOCK_DEFINITIONS],
      randomSeed: 42,
      allowDuplicates: true,
    });
    expect(shouldConfirmPlacementReplacement(random, 100)).toBe(true);
  });

  it("recognizes the exact initial definition IDs and boundaries", () => {
    const initial = createDefaultBlocks(100);
    expect(matchesInitialDefinitionLayout(initial, 100)).toBe(true);
    expect(shouldConfirmPlacementReplacement(initial, 100)).toBe(false);

    const changedBoundary = initial.map((block, index) =>
      index === 0 ? { ...block, endSec: block.endSec - 1 } : block,
    );
    expect(matchesInitialDefinitionLayout(changedBoundary, 100)).toBe(false);
    expect(shouldConfirmPlacementReplacement(changedBoundary, 100)).toBe(true);

    const changedDefinition = initial.map((block, index) =>
      index === 1 ? { ...block, definitionId: "builtin-stop" } : block,
    );
    expect(shouldConfirmPlacementReplacement(changedDefinition, 100)).toBe(true);
  });

  it("ignores placement IDs and definition values when checking the layout", () => {
    const initial = createDefaultBlocks(100).map((block, index) => ({
      ...block,
      id: `restored-${index}`,
      source: "manual" as const,
    }));
    expect(matchesInitialDefinitionLayout(initial, 100)).toBe(true);
    expect(shouldConfirmPlacementReplacement(initial, 100)).toBe(false);
  });
});
