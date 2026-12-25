import { describe, expect, it } from "vitest";
import {
  classifyIntakeFile,
  decideFileIntake,
  getAudioFileHandle,
} from "./fileIntake";

describe("unified file intake", () => {
  it("classifies audio, project JSON, and unsupported files", () => {
    expect(classifyIntakeFile({ name: "voice.wav", type: "audio/wav" })).toBe("audio");
    expect(classifyIntakeFile({ name: "project.ufocsv.json", type: "application/json" })).toBe("project");
    expect(classifyIntakeFile({ name: "notes.txt", type: "text/plain" })).toBe("unsupported");
    expect(classifyIntakeFile({ name: "reference.csv", type: "text/csv" })).toBe("reference");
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

  it("decides reference-only and mixed audio/reference/project intake", () => {
    const reference = { name: "reference.csv", type: "text/csv" };
    const audio = { name: "voice.wav", type: "audio/wav" };
    const project = { name: "project.ufocsv.json", type: "application/json" };

    expect(decideFileIntake([reference])).toMatchObject({ kind: "reference", file: reference });
    expect(decideFileIntake([audio, reference])).toMatchObject({
      kind: "mixed",
      audio,
      reference,
    });
    expect(decideFileIntake([audio, reference, project])).toMatchObject({
      kind: "mixed",
      audio,
      reference,
      project,
    });
  });

  it("associates a mixed drop's audio handle only with the audio file", () => {
    const audio = { name: "voice.wav", type: "audio/wav" };
    const project = { name: "project.json", type: "application/json" };
    const reference = { name: "reference.csv", type: "text/csv" };
    const decision = decideFileIntake([project, reference, audio]);
    const handles = {
      audio: { name: "voice.wav" },
      project: { name: "project.json" },
      reference: { name: "reference.csv" },
    };

    expect(getAudioFileHandle(decision, [
      { file: project, handle: handles.project },
      { file: reference, handle: handles.reference },
      { file: audio, handle: handles.audio },
    ])).toBe(handles.audio);
    expect(getAudioFileHandle(decideFileIntake([project]), [
      { file: project, handle: handles.project },
    ])).toBeNull();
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
