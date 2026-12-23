import { describe, expect, it } from "vitest";
import { BLOCK_TYPES } from "../blocks/types";
import {
  blockTypeIndex,
  isBlockTypeActivationKey,
  moveBlockTypeIndex,
} from "./blockTypeDropdown";

describe("block type dropdown logic", () => {
  it("moves through options cyclically", () => {
    expect(moveBlockTypeIndex(0, "ArrowUp", 4)).toBe(3);
    expect(moveBlockTypeIndex(3, "ArrowDown", 4)).toBe(0);
    expect(moveBlockTypeIndex(1, "ArrowDown", 4)).toBe(2);
  });

  it("recognizes activation keys and selected indexes", () => {
    expect(isBlockTypeActivationKey("Enter")).toBe(true);
    expect(isBlockTypeActivationKey(" ")).toBe(true);
    expect(isBlockTypeActivationKey("Escape")).toBe(false);
    expect(blockTypeIndex(BLOCK_TYPES, "finish")).toBe(3);
  });
});
