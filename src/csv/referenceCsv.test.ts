import { describe, expect, it } from "vitest";
import {
  convertReferenceToBlocks,
  lookupReferenceState,
  parseReferenceCsv,
} from "./referenceCsv";

describe("reference CSV", () => {
  it("accepts duplicate and short-hold rows while rejecting malformed rows", () => {
    const tolerant = parseReferenceCsv(
      "\uFEFF0,0,0\r\n10,0,30\r\n20,0,30\r\n30,1,40\r\n",
      "reference.csv",
      4,
    );
    expect(tolerant.errors).toEqual([]);
    expect(tolerant.reference?.rowCount).toBe(4);
    expect(tolerant.reference?.warnings.length).toBeGreaterThan(0);

    expect(parseReferenceCsv("0,2,30\n", "bad.csv", 4).errors.length).toBeGreaterThan(0);
    expect(parseReferenceCsv("10,0,30\n10,0,40\n", "bad.csv", 4).errors.join("\n")).toContain("時間");
    expect(parseReferenceCsv("0,0,101\n", "bad.csv", 4).errors.join("\n")).toContain("speed");
  });

  it("looks up reference speed and returns zero before the first row", () => {
    const parsed = parseReferenceCsv(
      "10,0,35\n30,1,55\n50,0,0\n",
      "reference.csv",
      6,
    );
    const reference = parsed.reference!;
    expect(lookupReferenceState(reference, 0.5)).toMatchObject({ speed: 0, isStopped: true });
    expect(lookupReferenceState(reference, 2)).toMatchObject({ speed: 35, signedSpeed: 35 });
    expect(lookupReferenceState(reference, 3)).toMatchObject({ speed: 55, signedSpeed: -55 });
  });

  it("converts long stops, active levels, and merges short rests/full duration", () => {
    const parsed = parseReferenceCsv(
      "0,0,0\n50,0,35\n80,0,55\n120,1,85\n170,0,0\n220,0,40\n",
      "reference.csv",
      25,
    );
    const reference = parsed.reference!;
    const blocks = convertReferenceToBlocks(reference, 25);

    expect(blocks.every((block) => block.startSec >= 0 && block.endSec <= 25)).toBe(true);
    expect(blocks[0].startSec).toBe(0);
    expect(blocks[blocks.length - 1].endSec).toBe(25);
    expect(blocks.reduce((sum, block) => sum + (block.endSec - block.startSec), 0)).toBe(25);
    expect(blocks.some((block) => block.definitionId === "builtin-finish")).toBe(true);
    expect(blocks.some((block) => block.definitionId === "builtin-tease")).toBe(true);
    expect(blocks.some((block) => block.definitionId === "builtin-stop")).toBe(true);
    for (let i = 1; i < blocks.length; i += 1) {
      expect(blocks[i].startSec).toBe(blocks[i - 1].endSec);
      expect(blocks[i].definitionId).not.toBe(blocks[i - 1].definitionId);
    }
  });

  it("fills a realistic 2.0-second rest with the surrounding active type", () => {
    const parsed = parseReferenceCsv(
      "0,0,40\n50,0,0\n70,0,42\n120,0,40\n",
      "reference.csv",
      12,
    );
    const blocks = convertReferenceToBlocks(parsed.reference!, 12);
    expect(blocks.filter((block) => block.definitionId === "builtin-stop")).toHaveLength(0);
  });

  it("fills a realistic 3.2-second rest with the surrounding active type", () => {
    const parsed = parseReferenceCsv(
      "0,0,40\n60,0,0\n92,0,42\n150,0,40\n",
      "reference.csv",
      15,
    );
    const blocks = convertReferenceToBlocks(parsed.reference!, 15);
    expect(blocks.filter((block) => block.definitionId === "builtin-stop")).toHaveLength(0);
  });

  it("keeps a 5-second stopped interval as a stop block", () => {
    const parsed = parseReferenceCsv(
      "0,0,40\n100,0,0\n150,0,42\n200,0,40\n",
      "reference.csv",
      20,
    );
    const blocks = convertReferenceToBlocks(parsed.reference!, 20);
    const stop = blocks.find((block) => block.definitionId === "builtin-stop");
    expect(stop).toBeDefined();
    expect(stop?.startSec).toBe(10);
    expect(stop?.endSec).toBe(15);
  });

  it("preserves a 3-second intro stop", () => {
    const parsed = parseReferenceCsv(
      "0,0,0\n30,0,40\n120,0,40\n",
      "intro.csv",
      12,
    );
    const blocks = convertReferenceToBlocks(parsed.reference!, 12);
    expect(blocks[0]).toMatchObject({
      definitionId: "builtin-stop",
      startSec: 0,
      endSec: 3,
    });
  });

  it("preserves a 3-second outro stop", () => {
    const parsed = parseReferenceCsv(
      "0,0,40\n90,0,0\n120,0,0\n",
      "outro.csv",
      12,
    );
    const blocks = convertReferenceToBlocks(parsed.reference!, 12);
    expect(blocks[blocks.length - 1]).toMatchObject({
      definitionId: "builtin-stop",
      startSec: 9,
      endSec: 12,
    });
  });
});
