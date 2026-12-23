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

## Stage 7: Unified file intake

Goal: make drag and drop understand every file type the editor accepts.

Implement:

- Classify dropped/selected files as audio, project JSON, or unsupported using extension, MIME type, and project-content validation where needed.
- Dropping a project JSON alone loads it as a pending project or restores it against already-loaded matching audio.
- Dropping audio and project JSON together loads both and restores blocks/settings after duration validation.
- Keep existing picker behavior working.
- Unsupported files show a friendly Japanese message naming supported audio formats and project JSON; do not report project JSON as an unsupported audio format.
- Add unit tests for classification and mixed-file intake decisions where practical.

Checkpoint:

- Project JSON drag and drop works alone, with matching audio already loaded, and together with its audio file.
- Invalid JSON and duration mismatch still produce clear errors.
- Tests and production build pass; `docs/STATE.md` is updated.

Suggested commit message: `fix: route dropped project files correctly`

## Stage 8: Integrated playback and motion simulation

Goal: let the user listen, seek, edit, and inspect generated motion without an external player.

Implement:

- Retain the loaded local File/Blob for browser media playback through an object URL; revoke it on replacement/unmount.
- Add play/pause, seek bar, current time/duration, ±5 second seek, playback-rate selection, and selected-range loop.
- Draw one synchronized playhead across waveform, block lane, and speed curve.
- Add one center-origin signed speed meter. Direction `0` is clockwise/right and positive; direction `1` is counterclockwise/left and negative; speed `0` is centered.
- Show current direction, speed, block type, and rest/stop state derived from audio current time and latest generated motion.
- Waveform short click seeks; drag beyond a small threshold selects a range; seek bar only seeks.
- Add split-at-playhead and easy stop conversion from the current position/selection using existing block operations and undo.
- If the browser cannot play an analyzable file, show a clear playback-unavailable message while keeping editing/export available.
- Avoid full React rerenders at animation-frame rate where practical; isolate playhead/meter updates.
- Add tests for motion-state lookup and click-versus-drag decision logic where practical.

Checkpoint:

- The user can play, pause, seek, loop a selected range, edit blocks, and watch the meter without leaving the editor.
- Editing while playing updates simulation from the latest generated motion.
- Long WAV playback does not require retaining decoded PCM.
- Tests and production build pass; `docs/STATE.md` is updated.

Suggested commit message: `feat: add integrated playback simulation`

## Stage 9: Seeded motion variation

Goal: remove predictable fixed rest and reversal timing without losing reproducibility.

Implement:

- Add a deterministic seeded PRNG and a seed setting persisted in browser settings and project JSON.
- Add a reroll action that changes only the seed.
- Vary stimulation-load threshold per rest cycle by about ±20%.
- Vary forced-rest duration around the configured guide; with a 2.0-second guide, use roughly 1.2–3.2 seconds concentrated near the guide.
- Vary target direction holds by about ±35%, with occasional longer holds; preserve the hard 1.0-second minimum.
- Add small bounded speed/ramp variation without frame jitter or limit violations.
- Preserve stop blocks, silence behavior, speed limits, validation, and synchronous export regeneration.
- Add tests proving same-seed reproducibility, different-seed variation, non-constant forced rests, and invariant preservation.

Checkpoint:

- Regenerating with the same seed reproduces the same CSV.
- Rerolling changes rest/reversal timing while statistics remain in the intended range.
- Tests and production build pass; `docs/STATE.md` is updated.

Suggested commit message: `feat: add seeded motion variation`

## Stage 10: Feedback acceptance and documentation

Goal: verify Stages 7–9 as one editing workflow and update user documentation.

Implement:

- Run the full test suite and production build.
- Check project JSON drag and drop, integrated playback/simulation, editing while playing, range loop, split-at-playhead, stop conversion, seed reroll, project restore, and CSV export.
- Update the Japanese root `README.md` usage section for playback, simulation, drag-and-drop project loading, and seed reroll.
- Record remaining known issues in `docs/STATE.md`; do not add context assist or attachment-coefficient controls.

Checkpoint:

- The complete edit-listen-simulate-reroll-export loop works locally.
- README matches actual behavior.
- Tests and production build pass.

Suggested commit message: `docs: document playback simulation workflow`

## Stage 11: GUI refinement and branding

Goal: apply owner feedback after using the Stage 10 simulator.

Implement:

- Remove text shadow from block labels in the timeline; labels must remain readable without shadow.
- Reorganize the editor vertically: playback controls at the top, waveform/block visualizer below them, and editing controls below the visualizer.
- Move split-at-playhead and stop-at-playhead into the editing-control row below the waveform area, alongside existing editing actions. Put Undo at the far right end of that row.
- Remove the reset-to-default-blocks feature and its button entirely. Reloading the audio is the owner's intended way to restart from defaults.
- Make the block-list scroll area vertically resizable by dragging. Preserve its current default height and allow expanding it; a sensible minimum height is acceptable.
- Change default blocks from 30% stop / 30% normal / 40% finish to 30% tease / 30% normal / 40% finish. Update tests and documentation that describe defaults.
- Make the block-type dropdown easier to find and identify: show the corresponding muted warm block color immediately to the left of the selected type label/control. Native `<option>` elements cannot reliably render color swatches, so use a visible color swatch beside the select (and update it with the selected/current type) or a custom accessible dropdown if justified. Do not rely on option styling alone.
- Change the page header title to `Sumire ─ UFOTW CSV Local Generator`.
  - `Sumire` is the prominent word: violet theme color and slightly larger than the subtitle.
  - `─ UFOTW CSV Local Generator` remains about the current title size and uses a softer dark gray/black.
  - In dark mode, keep the subtitle readable with an appropriately softened light color.
- Use the supplied logo assets in `public/`:
  - `public/sumire-logo.png` (512x512) displayed at a small header size to the left of the title.
  - `public/favicon.ico` and `public/favicon-32.png` referenced from `index.html`.
  - Update the HTML document title to `Sumire ─ UFOTW CSV Local Generator`.
- Preserve waveform colors and the Stage 10 muted warm block palette.
- Update the Japanese README where default blocks or editor layout are described.

Checkpoint:

- Header shows logo, violet `Sumire`, and softer subtitle; favicon loads.
- Playback, visualizer, and editing controls appear in the requested order.
- Undo is at the far right of the editing row; reset-to-default is gone.
- Block labels have no text shadow.
- Block list can be drag-resized from its current default height.
- New audio loads with tease/normal/finish defaults.
- Block-type control shows its theme color beside the label.
- Tests and production build pass; `docs/STATE.md` updated.

Suggested commit: `feat: refine editor layout and branding`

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
- Stage 7 file intake: Gemini Helium, Medium thinking.
- Stage 8 playback/simulation GUI: Gemini Hydrogen, Medium thinking; High only for synchronization or interaction conflicts.
- Stage 9 seeded variation: Gemini Hydrogen, Medium or High thinking.
- Stage 10 acceptance/documentation: Gemini Helium, Medium thinking.
- Stage 11 GUI refinement/branding: routine GUI model; escalate only for layout or dropdown issues.

Avoid Extra thinking unless a stage is blocked by a genuinely hard design or debugging problem. If a lower setting fails twice on the same issue, escalate one level rather than retrying repeatedly.
