import { describe, expect, it } from "vitest";
import { isDefinitionActivationKey, moveDefinitionIndex } from "./definitionDropdown";

describe("definition dropdown logic", () => {
  it("moves indexes without leaving the option range", () => {
    expect(moveDefinitionIndex(0, "ArrowUp", 4)).toBe(3);
    expect(moveDefinitionIndex(3, "ArrowDown", 4)).toBe(0);
  });
  it("recognizes activation keys", () => {
    expect(isDefinitionActivationKey("Enter")).toBe(true);
    expect(isDefinitionActivationKey(" ")).toBe(true);
  });
});
