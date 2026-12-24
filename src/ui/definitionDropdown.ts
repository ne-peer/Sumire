export function moveDefinitionIndex(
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

export function isDefinitionActivationKey(key: string): boolean {
  return key === "Enter" || key === " ";
}
