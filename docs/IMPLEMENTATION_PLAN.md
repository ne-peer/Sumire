# Implementation Plan

This project is implemented in stages because AI agents may be switched frequently to stay within free tiers. Do not attempt the whole MVP in one agent session unless the human owner explicitly asks for that.

## Rules for every stage

- Complete only the requested stage.
- Stop at the stage checkpoint even if quota remains, unless the human owner explicitly asks to continue.
- Keep the repository buildable at the end of the stage.
- Run the relevant tests and build command.
- Update `docs/STATE.md` before finishing.
- Report completed work, tests, known issues, and the exact next stage.
- Suggest a commit message, but do not commit or push unless the human owner explicitly asks.
- If quota may run out during the stage, stop earlier at a safe checkpoint and record exactly what remains in `docs/STATE.md`.
- Do not implement later-stage features early if doing so makes the current stage harder to review or recover.

## Stage 0: Documentation baseline

Owner: human

- Review the repository file list.
- Commit `AGENTS.md`, `LICENSE`, and `docs/` as the documentation baseline.
- Confirm the working tree is clean before giving the repository to an implementation agent.

Checkpoint: documentation is committed and no implementation code exists yet.

## Stage 1: Project scaffold

Goal: create a minimal, buildable local web app skeleton.

Implement:

- React + TypeScript + Vite project setup.
- Test setup suitable for unit tests.
- Basic app shell with a placeholder screen.
- Folder structure for audio, blocks, motion, CSV, project, and UI modules.
- README with local development, test, and build commands.
- `.gitignore` for dependencies, build output, local audio, generated CSV files, and private project files.

Do not implement:

- Audio analysis
- Motion generation
- Block editing
- CSV export

Checkpoint:

- Development server starts.
- Tests pass.
- Production build passes.
- `docs/STATE.md` is updated.

Suggested commit message: `chore: scaffold local web app`

## Stage 2: Core domain logic

Goal: implement and test the non-UI core.

Implement:

- Shared types for blocks, settings, motion events, and project data.
- Default block generation: 30% stop, 30% normal, 40% finish.
- Block editing operations: split, resize boundary, change type, merge/delete, range-to-stop conversion.
- CSV serialization: UTF-8 BOM, CRLF, no header, final stop row.
- CSV validation.
- Motion statistics calculation.
- Unit tests for all of the above.

Do not implement:

- Real audio decoding
- Waveform GUI
- Full motion generation algorithm

Checkpoint:

- Core logic is covered by tests.
- Invalid CSV states are rejected.
- Block invariants are preserved after editing operations.
- `docs/STATE.md` is updated.

Suggested commit message: `feat: add core block and CSV logic`

## Stage 3: Audio loading and analysis

Goal: load local audio and produce analysis frames.

Implement:

- Local audio file picker and drag-and-drop.
- Web Audio API decoding.
- 100 ms analysis frames.
- Left/right RMS, peak, dB, voice activity, relative loudness, and speech continuity.
- Main-channel selection: auto, left, right.
- Excitement score with smoothing.
- Synthetic-audio or generated-fixture tests where feasible.
- Basic UI showing file name, duration, selected main channel, and analysis summary.

Do not implement:

- Full block editing GUI
- Final motion generation tuning

Checkpoint:

- A local WAV file can be loaded without uploading it.
- Analysis frames are produced.
- Main-channel selection behaves sensibly for different left/right speech.
- `docs/STATE.md` is updated.

Suggested commit message: `feat: add local audio analysis`

## Stage 4: Motion generation

Goal: generate motion events from blocks, settings, and audio analysis.

Implement:

- Block base speed ranges.
- Excitement-based speed modulation.
- Speed clamping to 20–90, with normal output in 30–80.
- Speed ramping.
- Direction scheduling with minimum 1.0-second hold.
- Rest scheduling using natural silence and stimulation load.
- Stop-block enforcement.
- Generated-motion statistics.
- Unit tests for direction hold, speed limits, rest behavior, and stop blocks.

Checkpoint:

- Motion events can be generated from analysis data and blocks.
- CSV serialization of generated motion passes validation.
- Statistics match the generated motion.
- `docs/STATE.md` is updated.

Suggested commit message: `feat: generate motion from audio analysis`

## Stage 5: Editing GUI

Goal: make the generator usable.

Implement:

- Waveform display.
- Block lane aligned with waveform.
- Draggable block boundaries.
- Block split, merge/delete, and type change.
- Range selection and conversion to stop block.
- Threshold settings through text/number inputs.
- Statistics panel.
- Generated speed curve if feasible.
- Optional audio playback and playhead synchronization if it does not destabilize the stage.

Checkpoint:

- The user can load audio, see default blocks, edit blocks, change thresholds, and inspect statistics.
- Stop-block conversion is easy.
- `docs/STATE.md` is updated.

Suggested commit message: `feat: add waveform and block editor`

## Stage 6: Export, project files, and MVP acceptance

Goal: finish the MVP loop.

Implement:

- CSV export with configurable suffix.
- Project JSON export and import.
- Settings persistence.
- Error handling for unsupported or undecodable audio.
- Final validation before export.
- README usage instructions.
- Acceptance check against `docs/SPEC.md`.

Checkpoint:

- The user can load audio, edit blocks, export CSV, save a project, reload it, and export again.
- Audio is not sent externally.
- Tests and production build pass.
- `docs/STATE.md` records MVP status and remaining issues.

Suggested commit message: `feat: complete MVP export workflow`

## First prompt for an implementation agent

Use this prompt for Stage 1:

```text
Read AGENTS.md and follow it.
Then read docs/STATE.md, docs/IMPLEMENTATION_PLAN.md, docs/SPEC.md, docs/DECISIONS.md, and docs/PDCA.md.

Implement only Stage 1 from docs/IMPLEMENTATION_PLAN.md.
Do not implement later stages.
Keep the repository buildable.
Run the relevant tests and production build.
Update docs/STATE.md before finishing.
Do not commit or push unless I explicitly ask.
In your final report, state what changed, what was verified, known issues, the suggested commit message, and the exact next stage.
```

## Model selection guidance

When using Antigravity on the free plan, prefer quota-efficient settings:

- Stage 1 scaffold: Gemini Helium, Medium thinking.
- Stage 2 core logic and tests: Gemini Hydrogen, Medium thinking. Use High only for tricky invariants or repeated failures.
- Stage 3 audio analysis: Gemini Hydrogen, Medium or High thinking.
- Stage 4 motion generation: Gemini Hydrogen, High thinking for algorithm work.
- Stage 5 GUI: Gemini Helium, Medium thinking for routine UI work. Use Gemini Hydrogen, Medium thinking for complex drag/editing behavior.
- Stage 6 export and acceptance: Gemini Helium, Medium thinking, escalating only for failures.

Avoid Extra thinking unless a stage is blocked by a genuinely hard design or debugging problem. If a lower setting fails twice on the same issue, escalate one level rather than retrying repeatedly.
