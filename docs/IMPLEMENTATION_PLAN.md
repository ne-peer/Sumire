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
- Default block generation: 30% tease, 30% normal, 40% finish.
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

## Stage 12: Reference CSV, privacy note, and footer

Goal: inspect an existing CSV created outside Sumire, optionally convert it into editable blocks, and add trust/branding information.

Implement:

### Reference CSV (read-only first)

- Extend unified file intake to classify `.csv` as a reference CSV in addition to audio and project JSON.
- Support loading reference CSV alone as pending reference, with matching audio already loaded, and together with audio in one drop. If project JSON, audio, and CSV are dropped together, handle them without ambiguity or show a clear message.
- Parse UFOSA-compatible headerless `time,direction,speed` rows with 100 ms timestamps. Reuse existing CSV parsing/validation where practical, but do not reject an otherwise readable reference solely for Sumire generation preferences such as short direction holds or duplicate final stop rows; report those as warnings when useful. Reject malformed rows, non-increasing timestamps, invalid direction, and speeds outside 0–100 with clear Japanese errors.
- Keep the reference CSV read-only and separate from generated motion. Loading it must not overwrite blocks, settings, project data, or the source file.
- Display the reference speed curve over the waveform in a visually distinct but muted style. Provide a simulation source toggle: generated result / reference CSV. The signed meter, current speed, direction, and stopped state must follow the selected source and audio playback time.
- Show reference filename, row count, covered time range, active ratio, duration-weighted mean/median/max speed, direction flips, and rest count where practical.
- Warn when reference coverage differs materially from audio duration. Before the first row and after the last row, simulation speed is 0 unless the CSV explicitly says otherwise.
- Allow clearing/replacing the reference CSV.

### Convert reference CSV to editable blocks

- Add a clearly labeled `Sumireで編集する` button for the loaded reference CSV.
- Conversion is an explicit one-step action. Before replacing current blocks, show confirmation explaining that current blocks will be replaced, Undo can restore them, and the reference CSV remains available for comparison.
- Convert approximately, not as exact motion reconstruction:
  - Long stopped intervals become stop blocks. Short rests used as stimulation pauses must not create block boundaries.
  - Classify active regions as tease/normal/finish from duration-weighted speed level and trend, with smoothing/hysteresis so brief ramps do not fragment blocks.
  - Merge adjacent blocks of the same type and absorb very short blocks into neighbors.
  - Cover the full audio duration with valid contiguous blocks, including stop blocks before the first active row or after the final active row when appropriate.
  - Initial guide thresholds may be: stop intervals of roughly 4–5 seconds or longer; active median speed up to about 45 = tease, about 46–60 = normal, above about 60 = finish. Tune only with tests/fixtures and document the chosen values.
- After conversion, switch simulation source back to generated result, keep the reference curve available, and push the previous blocks onto Undo history.
- Add unit tests for CSV intake/parsing tolerance, reference state lookup, long-stop conversion, short-rest non-fragmentation, speed classification, full-duration coverage, and same-type merging.

### Privacy note and footer

- Under the header description `ローカル音声ファイルから UFOTW 用 UFOSA 互換 CSV を生成するツール`, add this exact Japanese privacy note in smaller, lower-contrast text:
  `音声ファイルの読み込み、解析、編集、CSV生成はすべてブラウザ内で行われ、音声やプロジェクトデータが外部へ送信されることはありません。`
- Add a horizontal footer inspired by WhiteRoom:
  `Sumire v<version>    Developed by ne_peer    © 2026 ne_peer    github.com/ne-peer/Sumire`
- The repository text links to `https://github.com/ne-peer/Sumire`.
- Read the version from `package.json` through the existing app-info mechanism or an equivalent single source of truth; do not hard-code a second version string in the footer.
- Footer remains readable in light/dark themes and wraps gracefully on narrow widths.

Checkpoint:

- Existing CSV can be inspected read-only against waveform/playback without changing editable blocks.
- `Sumireで編集する` converts it to valid editable blocks after confirmation; Undo restores prior blocks; reference remains comparable.
- Privacy note and footer are visible; footer version matches `package.json`.
- Tests and production build pass; README and `docs/STATE.md` updated.

Suggested commit: `feat: add reference CSV inspection and conversion`

## Stage 13: Block-type dropdown color inside control

Goal: move block color from outside the native select into the dropdown control and its options.

Implement:

- Replace the block-type native `<select>` plus external swatch with an accessible custom dropdown/listbox, because native `<option>` content cannot reliably contain a color swatch across browsers.
- Closed control shows, inside its border: block-color swatch at left, selected Japanese label, and dropdown indicator at right.
- Open menu shows every option with its own block-color swatch immediately left of its label. Do not place swatches outside the control/menu.
- Preserve muted warm palette: stop gray, tease pale peach, normal soft coral orange, finish deeper rose-pink coral.
- Keyboard support: focusable control, Enter/Space opens, ArrowUp/ArrowDown moves, Enter/Space selects, Escape closes, Tab closes/moves focus naturally.
- Mouse support: click opens/closes, click option selects, outside click closes.
- Expose appropriate listbox/option semantics and selected state.
- Menu must not be clipped by the resizable block-table scroll area; position it so all four options remain usable near the bottom of the table.
- Keep existing block-type change behavior and Undo history unchanged.
- Remove the external swatch.
- Add focused component/logic tests where practical; run full tests/build and update README/STATE if behavior description changes.

Checkpoint:

- Closed dropdown and every open option show color inside the control/menu.
- No external block-color swatch remains.
- Keyboard and mouse selection work; menu is not clipped by block table.
- Tests/build pass.

Suggested commit: `fix: move block colors inside type dropdown`

## Stage 14: Waveform viewport, integrated blocks, and reference emphasis

Goal: make long tracks easier to inspect/edit with an overview map, wheel zoom, integrated rounded blocks, and clearer reference-CSV emphasis.

### Overview map and viewport

- Show an overview map above the main waveform only when audio duration is longer than 10 minutes.
- Initial main viewport is the full track.
- Overview shows full waveform, block colors, playhead, and a clear viewport frame for the main waveform range.
- Clicking the overview centers the main viewport on that time without changing viewport duration. Dragging the viewport frame moves the main viewport. Clamp to track bounds.
- Mouse wheel over the overview map or main waveform area zooms the main viewport in/out. Wheel elsewhere keeps normal page scrolling. Prevent page scroll only while handling wheel zoom over those areas.
- Zoom around the pointer time where practical. Set sensible minimum/maximum viewport durations; maximum is full track. Do not require a zoom slider or preset buttons.
- Main waveform renders only the viewport range: waveform, generated/reference speed curves, integrated blocks, selection, playhead, boundary handles.
- Existing interactions remain accurate in zoomed view: click seek, drag range selection, block selection, boundary dragging, split/stop at playhead, range loop.
- During playback, if playhead leaves the zoomed viewport, follow by moving viewport so playback remains visible. Manual overview/viewport interaction temporarily pauses follow until playback re-enters or user seeks/plays again; implement a simple predictable rule and document it in STATE.
- Tracks of 10 minutes or less keep full-track main view and no overview map.

### Integrated rounded blocks

- Remove the separate block lane below the waveform and integrate blocks into the main waveform area.
- Reserve label space above the waveform inside the integrated area.
- Each visible block is a rounded colored region with a small gap from neighbors, preserving the muted warm palette and waveform readability.
- Label at upper left of each block: `#<number> <Japanese type>`, for example `#1 焦らし`.
- The block containing the current playhead shows its number and type larger, inspired by the supplied music-editor reference. Other labels remain smaller.
- Narrow blocks may show number only or omit label to avoid overlap; selected/current block label should remain identifiable where practical.
- Selected block, boundary handles, playhead, and selection range remain visually distinct in light/dark themes.
- Block list and custom type dropdown remain below.

### Reference CSV emphasis

- Before conversion, while reference CSV is read-only: hide the generated orange solid speed curve and draw the reference CSV speed curve as a clear pink solid line.
- After `Sumireで編集する` conversion: show generated motion as orange solid line and reference CSV as pink dashed line for comparison.
- Simulation source toggle behavior remains consistent with the emphasized curve; do not silently change exported motion or blocks.
- Legend/labels must make clear which curve is generated vs reference in both states.

Tests/checkpoint:

- Unit tests for viewport clamping, wheel zoom around pointer, overview click/drag mapping, >10-minute overview threshold, playback follow decision, and reference curve style state where practical.
- Long track starts full view, overview appears, wheel zoom works only over map/main waveform, overview click/drag moves viewport, editing remains accurate zoomed.
- Integrated rounded blocks show `#N type`; current playhead block label is larger; separate block lane is gone.
- Read-only reference shows pink solid only; after conversion shows orange solid + pink dashed.
- Full tests/build pass; README and STATE updated.

Suggested commit: `feat: add waveform viewport and integrated blocks`

### Stage 14 follow-up: viewport pan and small UI fixes

Owner screen check approved the appearance and read-only reference display. Fix only:

- Shift+mouse wheel over the overview map or main waveform pans the viewport left/right without zooming or scrolling the page. Plain wheel remains zoom. Pan amount should scale with viewport duration and clamp to track bounds; manual pan pauses playback follow under the existing rule.
- Fix overview viewport-frame dragging: dragging the visible frame left/right must move the viewport. Click-to-center already works and must remain. Diagnose event conflicts (pointer capture, click handler, selection/range logic, child overlay hit-testing) and ensure frame drag does not trigger click-centering, seeking, range selection, or block editing.
- Remove block divider lines between integrated rounded blocks; rounded regions and gaps are sufficient. Preserve selected state and boundary-drag affordance.
- Make the Undo (`もとに戻す`) button light blue so it stands out slightly, readable in light/dark themes and distinct when disabled.
- Add/update unit tests for Shift-wheel pan and overview drag mapping where practical; browser-check frame dragging and Shift-wheel pan.
- Run tests/build, update README if operation instructions mention wheel behavior, and update STATE. No commit/push unless asked.

## Stage 15: Stereo waveform lanes and analysis source

Goal: fix the specification bug where only one stereo channel was shown/analyzed and left-only speech could be treated as silence.

### Display

- Main waveform always shows both stereo channels as two stacked lanes: left (`L`) above, right (`R`) below, with small labels and a subtle lane separator.
- Mono audio may show one lane or duplicate-free single-lane presentation; do not invent a second channel.
- Overview map may use a combined envelope for compactness, but must represent activity from either channel.
- Integrated rounded blocks, labels, selection, boundary dragging, playhead, generated/reference speed curves, zoom/pan, and click/drag interactions remain aligned across both lanes.
- Speed curves remain readable over the two-lane waveform; do not obscure either lane.

### Analysis source selection

- Add an analysis-source selector with `合成値（左右両方）`, `左のみ`, and `右のみ`. Default is combined.
- Display remains two-lane regardless of selected analysis source.
- Combined analysis: voice activity is active when either channel is active; loudness/excitement use a combined value that does not cancel opposite-phase or one-sided speech (for example max/RMS-style combination, not simple waveform averaging). Simultaneous left/right activity may contribute to excitement.
- Left-only/right-only analysis uses only that channel for voice activity, loudness, continuity, excitement, and generated motion.
- Changing source after audio load recomputes analysis-derived frames/excitement and regenerates motion/statistics/simulation without reloading audio or resetting blocks. Preserve viewport, playhead, selection, reference CSV, and Undo history where practical.
- Persist selected source in browser settings and project JSON.
- Legacy compatibility: existing `mainChannel: "auto"` migrates to combined; `"left"`/`"right"` migrate to corresponding source. New saves use the new source field or a clearly documented compatible representation. Invalid values remain rejected/fall back safely according to existing settings/project rules.
- Update labels/help so it is clear the selector affects automatic generation analysis, not waveform display or playback audio.

### Tests/checkpoint

- Synthetic stereo fixtures: left-only speech, right-only speech, alternating channels, simultaneous channels, mono.
- Combined mode detects left-only and right-only activity; left-only mode ignores right-only activity and vice versa.
- Two-lane rendering data/labels and overview combined envelope cover either-channel activity.
- Source switching regenerates motion without resetting blocks; legacy auto/left/right settings/projects load correctly.
- Browser-check two-lane display, source switching, zoom/pan, boundary editing, reference curves.
- Full tests/build pass; README and STATE updated.

Suggested commit: `fix: show and analyze both stereo channels`

## Stage 16: Stimulation block definition model and persistence

Goal: replace semantic block types with adjustable stimulation definitions at the data-model level while keeping the repository buildable.

- Implement SPEC section 24.1, 24.2, 24.5, and 24.6 data requirements.
- Add stable-ID block definitions, timeline placements referencing definitions, built-in stop/tease/normal/climax/finish defaults, 200-definition limit, and unlimited placements.
- Support definition add, duplicate, rename, recolor, reorder, and delete operations in core logic. Built-ins cannot be deleted. Force-deleting an in-use user definition replaces its placements with stop and preserves boundaries.
- Change initial placements to stop 20%, tease 20%, normal 20%, climax 20%, finish 10%, stop 10%.
- Persist definitions in browser settings. Add validated block-settings export/import data logic: definitions only, confirmed full replacement, missing-placement-definition warning/force path replacing affected placements with stop.
- Embed used definitions in project JSON. Old project JSON backward compatibility is not required; reject unsupported old projects clearly.
- A temporary adapter may keep the existing UI/motion path buildable during this stage, but do not add new behavior to the old semantic-type model. Mark any adapter for removal by Stage 19.
- Tests: defaults/layout, definition limit, edit propagation by reference, CRUD/reorder, built-in protection, force deletion, settings validation/replacement, project embedding, old-project rejection.

Checkpoint: core data and persistence represent the new model; existing app still builds; tests/build pass; STATE updated.

Suggested commit: `feat: add stimulation block definitions`

## Stage 17: Pattern motion engine and old-parameter removal

Goal: generate motion solely from block definitions, placements, silence analysis, and seed.

- Implement all five patterns from SPEC section 24.2, including fixed speed, selectable direction where required, acceleration low/high/interval/cycle count, stepped default, and smooth-transition option.
- Implement rest duration/count scheduling with internal nominal positions, seeded jitter up to ±20%, boundary reset, and packing/count reduction for short placements.
- Implement per-definition silence behavior. Default stops in silence; `無音区間も動作` continues. Silence pauses pattern/rest progress and resumes from the paused state.
- Keep silence threshold, analysis source, stereo lanes, seeded reproducibility, and reroll. Remove stimulation-load, direction-maintenance, speed-ramp, excitement-speed, and related old movement/stop parameters and dead functions. Git history is the recovery path.
- Change application-wide generated speed validation to 1–100, with stop fixed at 0. Update statistics, simulation lookup, synchronous CSV export validation, and reference conversion mapping to built-in presets by average speed without creating user definitions.
- Tests: every pattern, finish fixed 3-second reversal/no rest, acceleration counting and stepped/smooth output, silence pause/resume and continue option, rest jitter/reduction, boundary reset, same-seed reproducibility, speed limits, reference conversion.

Checkpoint: generated motion and CSV follow SPEC section 24; old motion parameters are gone; tests/build pass; STATE updated.

Suggested commit: `feat: generate motion from block patterns`

## Stage 18: Block definition editor and settings-file UI

Goal: make the new definition model fully editable in the GUI.

- Replace semantic block-type selection with a definition selector showing color and name, usable with up to 200 definitions.
- Add definition editor for name, color, pattern, pattern-specific speed/direction/acceleration fields, rest duration/count, and `無音区間も動作`. Stop speed remains fixed 0 with irrelevant controls disabled or omitted.
- Add user-definition create, duplicate, delete, and reorder controls. Editing a definition updates all placements, waveform labels/colors, statistics, simulation, and export immediately.
- Warn before deleting an in-use definition or importing a settings file that would orphan placements. Confirmed force paths replace affected placements with stop and preserve boundaries; Undo restores prior state where practical.
- Add block-settings file export/import UI with confirmation before full replacement and clear validation errors.
- Add random placement: multi-select definitions as an equal-probability pool, placement length in seconds (default 15), whole-waveform replacement after confirmation, final remainder as a shorter placement, Undo, redraw on repeated execution, no consecutive duplicate by default, allow-duplicates option, and disabled state when fewer than two definitions are selected. Placement randomness is separate from motion-seed jitter.
- Preserve waveform viewport, integrated blocks, playback/simulation, reference CSV workflow, unified intake, and existing editing operations.
- Browser-check definition editing propagation, 200-definition selector usability, force deletion, settings import/export, acceleration stepped/smooth option, silence option, and random placement redraw/duplicate option/remainder/Undo.
- Tests/build pass; README and STATE updated.

Checkpoint: users can manage and apply definitions without editing files manually.

Suggested commit: `feat: add block definition editor`

## Stage 19: Integration acceptance and cleanup

Goal: verify the new block model as one workflow and remove transitional code.

- Remove temporary adapters and any remaining old semantic block-type, stimulation-load, direction-maintenance, speed-ramp, excitement-speed, or obsolete settings code.
- Full tests and production build.
- Browser-check audio load initial layout, definition editing, placement assignment, playback/simulation, silence behavior, rest scheduling, seed reroll, settings export/import, project save/load with embedded definitions, reference CSV conversion, and synchronous CSV export.
- Verify old project JSON is rejected clearly and does not corrupt current state.
- Update Japanese README for definitions, patterns, rests, silence option, settings files, defaults, and initial layout.
- Record remaining tuning questions in STATE, especially rest packing/count reduction and initial preset feel after real-device use.
- Do not resume design redesign in this stage.

Checkpoint: complete edit-listen-simulate-export workflow uses only the new block model; README matches behavior; tests/build pass.

Suggested commit: `refactor: complete stimulation block model`


## Stage 20: Random placement length range

Goal: vary random-placement block lengths instead of splitting the track at one fixed interval.

- Replace the single placement-length input with minimum and maximum whole-second inputs, defaulting to 5 and 20 seconds.
- Draw each placement length uniformly in 1-second steps from the inclusive range. Equal minimum and maximum values keep fixed-length behavior.
- If editing the minimum exceeds the maximum, raise the maximum to the entered minimum. If editing the maximum goes below the minimum, lower the minimum to the entered maximum.
- Keep the final short remainder as one placement; do not redistribute the track.
- Preserve equal-probability definition selection, no-consecutive default, allow-duplicates option, disabled state below two selections, whole-track confirmation, redraw, and Undo.
- Update tests, Japanese README, and docs/STATE.md. Browser-check defaults, redraw variation, equal bounds, both automatic corrections, remainder, and Undo.
- Do not start design redesign in this stage.

Checkpoint: random placement lengths vary within the configured inclusive range and existing random-placement safeguards still work.

Suggested commit: `feat: vary random placement lengths`

## Stage 21: Pale-violet light theme and control shapes

Goal: implement the approved light-only design without changing application behavior. Do not add a dark theme or theme switch.

- Introduce semantic CSS theme tokens from SPEC section 25 and remove dark-blue/generic large-radius styling from the light theme.
- Apply pale-violet paper background, near-white panels, deep-violet ink, thin lavender borders, restrained panel radius, and local serif wordmark treatment.
- Use pill buttons for primary file/output/random-placement actions and near-square 3 px buttons for editing/definition/table controls. Remove novelty clipped corners if present.
- Restyle header, intake, playback, waveform editor, overview, integrated labels, block table, definition editor, random placement, settings, reference panel, output/statistics, privacy note, and footer.
- Preserve DOM workflow order and all pointer, keyboard, dropdown, resize, zoom/pan, drag, and responsive behavior. Prefer CSS and wrapper/class changes.
- Make waveform/overview/curve canvas colors consume theme tokens while preserving orange generated speed and pink reference semantics.
- Update tests if needed, Japanese README only if user-visible operation changes, and docs/STATE.md.
- Browser-check empty/loaded/reference/error/disabled/200-definition states at desktop and narrow widths, including with OS/browser dark preference enabled to confirm the app remains consistently light.

Checkpoint: the light theme matches the approved pale-violet direction and the complete workflow remains functional.

Suggested commit: `style: apply pale-violet light theme`


## Stage 22: Direction-colored generated speed curve

Goal: show rotation direction directly on the generated speed curve without making long-track rendering heavy.

- Aggregate left-active, right-active, mixed-direction, and stopped states per displayed pixel column together with existing minimum/maximum speed.
- Color left-only columns green, right-only columns red, mixed active-direction columns dark yellow, and stopped-only columns gray or pale orange, matching SPEC section 26 and the playback meter.
- Batch contiguous columns by color class; do not stroke one canvas path per frame or direction change.
- Replace the orange generated fill with a neutral translucent fill and update the legend.
- Preserve pink reference CSV solid/dashed behavior and all generation/playback/export behavior.
- Add focused tests for pixel-column classification and update docs/STATE.md.
- Browser-check zoomed-in reversals, zoomed-out mixed columns, stopped sections, reference overlay, and long-track responsiveness.

Checkpoint: direction is readable from the generated curve and rendering remains responsive on long tracks.

Suggested commit: `feat: color speed curve by rotation direction`

## Stage 23: Definition editor usability and frequency controls

Goal: make definition management easier to find and replace count/fixed-interval controls with intuitive frequency controls.

- Right-align definition-file actions; export is the primary violet pill. Preserve existing import/export behavior.
- Add drag-handle definition reordering with drop indicator; remove up/down buttons.
- Add confirmed built-in-only reset of name, color, and all values inside the selected definition editor.
- Replace rest count with rest frequency 0–100 and per-definition rest-jitter toggle, following SPEC section 27 safety caps.
- Consolidate long/fine reversal into reversal; add reversal frequency 0–10 and per-definition reversal-jitter toggle to reversal, stop-plus-rotation, acceleration, and constant patterns.
- Remove acceleration cycle-count reversal; preserve speed phase across direction reversal.
- Migrate browser-persisted, definition-file, and project-embedded legacy definitions; write only new format.
- Update built-in defaults, frequency interval hints, README, and docs/STATE.md.
- Add migration/motion/UI-logic tests and browser-check drag reorder, reset, file actions, frequency controls, and narrow layout.

Checkpoint: existing definitions survive migration, frequency controls behave safely on short placements, and definition management is discoverable without up/down buttons.

Suggested commit: `feat: add frequency controls to block definitions`

## Stage 24: Save CSV and project beside the audio file

Goal: open the CSV/project save dialog in the loaded audio file's directory and avoid accidental overwrite with an optional timestamp filename.

- Follow SPEC section 28.
- Retain a session-only audio `FileSystemFileHandle` from drag-and-drop and from `showOpenFilePicker()` file selection; preserve ordinary file-input/download fallbacks.
- Associate handles correctly in mixed audio/project/reference intake and replace the audio handle only after successful audio load.
- Export CSV/project through `showSaveFilePicker({ startIn: audioHandle, suggestedName })` when available; prepare/validate synchronously first to preserve user activation.
- Handle cancellation without error or fallback download; report actual saved filename only after writable stream closes.
- Add `appendExportTimestamp` generator setting, default on, output-area checkbox, persistence/project inclusion, and legacy missing-field default.
- Generate `<audio-base><outputSuffix>_<yyyymmdd-hhmmss>.csv` and `<audio-base>_<yyyymmdd-hhmmss>.ufocsv.json`; timestamp off preserves legacy names and browser/OS overwrite confirmation.
- Keep definition-file export unchanged.
- Add naming/settings/intake/export-helper tests; update README and docs/STATE.md.
- Browser-check Chrome/Edge drag-and-drop and picker intake, initial save directory, suggested names, cancel, timestamp on/off, overwrite, and fallback.

Checkpoint: CSV and project save dialogs start beside the loaded audio in supported Chromium browsers, timestamp naming is default-on and configurable, and unsupported/no-handle cases still export by ordinary download.

Suggested commit: `feat: save exports beside audio file`

## Stage 25: Collapsible definition editor above playback

Goal: reduce the initially visible complexity by moving stimulation-block definitions above playback in a remembered accordion, while keeping random placement one click away.

- Follow SPEC section 29. Do not add a quick mode.
- Show the definition section only after audio analysis, above the playback section.
- Accordion heading `刺激ブロック定義` with accessible toggle; collapsed on first use and expanded/collapsed state persisted in browser storage with collapsed fallback.
- Expanded content is the existing definition editor, definition-file actions, and random-placement settings.
- Preserve selected definition, pool checks, lengths, and duplicate option across collapse/reopen.
- Collapsed: show `ランダム配置` to the right of the heading, executing with current settings. Expanded: hide heading button and keep the existing button below random settings.
- Change random-placement default lengths to minimum 10 seconds, maximum 20 seconds; pool remains every non-stop definition checked by default.
- Skip replacement confirmation only when placements exactly match the untouched initial layout by definition IDs/boundaries; otherwise keep confirmation. Undo remains available.
- Add tests for accordion persistence/fallback, button visibility logic, 10/20 defaults, initial-layout detection, and confirmation decisions.
- Update README and docs/STATE.md. Browser-check placement, reload persistence, collapsed/expanded buttons, preserved settings, first/second random confirmation behavior, Undo, and narrow layout.

Checkpoint: definitions start collapsed above playback after first use, random placement remains available from the heading, expanded UI is unchanged in behavior, and only untouched initial placements skip replacement confirmation.

Suggested commit: `feat: collapse definition editor above playback`

## Stage 26: Silence-stop shortcut beside random placement

Goal: expose the common `-35 dB` silence threshold as a subtle checkbox beside random placement without adding a separate setting.

- Follow SPEC section 30.
- Add `無音区間はなるべく停止する` immediately right of the collapsed heading random-placement button.
- Expanded: right-align the inner random-placement action row and place the same checkbox right of its button.
- Style the checkbox smaller/muted; preserve readable narrow-width wrapping.
- Derive checked state exactly from `silenceThresholdDb === -35`; checking sets `-35`, unchecking sets `null` (automatic/empty settings field).
- Synchronize with manual threshold editing in settings in both directions. Do not add a separate persisted boolean or change per-definition silence behavior.
- Add focused tests for derivation/transitions where practical.
- Update README and docs/STATE.md. Browser-check collapsed/expanded placement, right alignment, settings synchronization, motion/export threshold use, and narrow layout.

Checkpoint: the subtle silence-stop checkbox is available beside random placement in both accordion states and exactly controls the existing `-35 dB` versus automatic threshold setting.

Suggested commit: `feat: add silence-stop shortcut beside random placement`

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
- Stage 12 reference CSV/conversion: stronger GUI/logic model; escalate for conversion segmentation issues.
- Stage 16 block definition model/persistence: stronger logic model; escalate for data-model or validation issues.
- Stage 17 pattern motion engine: stronger logic model, High thinking for timing/silence invariants.
- Stage 18 definition editor UI: routine GUI model; escalate for selector/editor state issues.
- Stage 19 acceptance/cleanup: routine model; escalate only for integration failures.
- Stage 20 random placement length range: routine GUI/logic model; escalate only for state synchronization issues.
- Stage 21 light theme: stronger GUI model; escalate for canvas/theme-token or interaction regressions.
- Stage 22 direction-colored curve: routine GUI/logic model; escalate for canvas performance issues.
- Stage 23 frequency controls: stronger logic/GUI model; escalate for migration or motion-timer regressions.
- Stage 24 save beside audio: stronger GUI/logic model; escalate for File System Access API typing, user-activation, or intake-handle association issues.
- Stage 25 collapsible definition editor: routine GUI/logic model; escalate for layout/state-preservation regressions.
- Stage 26 silence-stop shortcut: routine GUI/logic model; escalate only for settings-synchronization regressions.

Avoid Extra thinking unless a stage is blocked by a genuinely hard design or debugging problem. If a lower setting fails twice on the same issue, escalate one level rather than retrying repeatedly.
