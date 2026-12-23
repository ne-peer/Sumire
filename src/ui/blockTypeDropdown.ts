import type { BlockType } from "../blocks/types";

export function moveBlockTypeIndex(
  currentIndex: number,
  key: "ArrowUp" | "ArrowDown",
  optionCount: number,
): number {
  if (optionCount <= 0) return 0;
  if (key === "ArrowUp") {
    return (currentIndex - 1 + optionCount) % optionCount;
  }
  return (currentIndex + 1) % optionCount;
}

export function isBlockTypeActivationKey(key: string): boolean {
  return key === "Enter" || key === " ";
}

export function blockTypeIndex(types: readonly BlockType[], type: BlockType): number {
  return Math.max(0, types.indexOf(type));
}
