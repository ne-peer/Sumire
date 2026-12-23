import { describe, expect, it } from "vitest";
import { classifyIntakeFile, decideFileIntake } from "./fileIntake";

describe("unified file intake", () => {
  it("classifies audio, project JSON, and unsupported files", () => {
    expect(classifyIntakeFile({ name: "voice.wav", type: "audio/wav" })).toBe("audio");
    expect(classifyIntakeFile({ name: "project.ufocsv.json", type: "application/json" })).toBe("project");
    expect(classifyIntakeFile({ name: "notes.txt", type: "text/plain" })).toBe("unsupported");
  });

  it("decides project-only, audio-only, and mixed intake", () => {
    const project = { name: "project.ufocsv.json", type: "application/json" };
    const audio = { name: "voice.mp3", type: "audio/mpeg" };

    expect(decideFileIntake([project])).toMatchObject({ kind: "project", file: project });
    expect(decideFileIntake([audio])).toMatchObject({ kind: "audio", file: audio });
    expect(decideFileIntake([project, audio])).toMatchObject({
      kind: "mixed",
      project,
      audio,
    });
  });

  it("rejects unsupported and duplicate files with clear decisions", () => {
    const unsupported = decideFileIntake([
      { name: "notes.txt", type: "text/plain" },
    ]);
    expect(unsupported.kind).toBe("unsupported");
    expect("message" in unsupported && unsupported.message).toContain("プロジェクトJSON");

    const duplicate = decideFileIntake([
      { name: "one.wav", type: "audio/wav" },
      { name: "two.wav", type: "audio/wav" },
    ]);
    expect(duplicate.kind).toBe("ambiguous");
  });
});
