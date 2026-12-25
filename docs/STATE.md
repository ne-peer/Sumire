# Project State

This file is the handoff record for rotating AI coding agents. Read it before starting work and update it after every substantial task.

## Current status

- Date: 2026-12-26
- Phase: Stage 26 implementation complete; Stage 24–26 browser acceptance pending
- Platform: local web app
- Repository technical documents: English only; root README is Japanese user documentation
- Next task: Owner browser acceptance for Stage 26 and the previously pending Stage 24–25 checks

## Current decisions

- Audio stays local.
- CSV is UFOSA-compatible, headerless `time,direction,speed`, time unit 100 ms.
- Pattern motion from SPEC section 24 is implemented in Stage 17: fixed definition speeds in range 1–100, stop fixed at 0, pattern-based motion, rest duration/count, and per-definition silence behavior.
- Initial layout: stop 20%, tease 20%, normal 20%, climax 20%, finish 10%, stop 10%.
- Attachment coefficient is adjusted during playback, not in the generator.
- Context assist is a future feature.
- Thresholds are editable through text/number inputs from the MVP.
- Repository technical documents are English only. The root README is Japanese user documentation following WhiteRoom. Japanese history is maintained outside the repository by Sumire.
- Direction `0` is treated as clockwise/right rotation until real-device checking disproves it.
- Playback/simulation belongs in the editing screen, not a separate simulator.
- Rest and reversal timing must use seeded bounded variation rather than fixed predictable timing.
- Block definitions are capped at 200; placements are unlimited. Editing a definition applies to all placements using it.
- Old project JSON backward compatibility is not required for the new block model. Project JSON will embed used definitions; block-settings files contain definitions only and replace after confirmation.
- Stage 23 approved: right-aligned definition file actions with primary export, drag reorder without up/down buttons, built-in full reset, rest frequency 0–100, reversal frequency 0–10 on all non-stop patterns, per-definition jitter toggles, four-pattern consolidation, legacy migration.
- Generated speed curve direction colors approved: left green, right red, mixed pixel columns dark yellow, stopped gray/pale orange, reference pink unchanged; aggregate per pixel column for performance.
- Design direction approved: pale-violet light theme only regardless of OS preference; no dark theme or switch. Preserve vertical workflow order and regroup only where spacious; keep block table/settings/output/statistics. Serif Sumire wordmark, pill primary actions, near-square editing controls, no dark blue or novelty clipped buttons. Optimize block colors and contrast for light surfaces without rewriting user-defined colors.
- Stage 18 includes random placement: equal draw from multiple selected definitions, placement length range in whole seconds (default minimum 10, maximum 20; equal bounds are fixed length; editing one bound past the other automatically moves the other bound to match), whole-waveform replacement after confirmation, final remainder retained, no consecutive duplicate by default, allow-duplicates option, disabled below two selections, Undo, and redraw on repeated execution.
- Stage 24 approved: CSV/project export uses a save dialog starting in the loaded audio directory when File System Access API and an audio handle are available. Timestamp filename setting defaults on and can be turned off for legacy names/overwrite confirmation. Ordinary download remains the unsupported/no-handle fallback; definition export is unchanged.
- Random-placement pool defaults to every non-stop definition checked. Newly added/imported non-stop definitions join the pool; user-unchecked existing definitions stay unchecked.
- Windows one-click launcher `Start-Sumire.cmd` was prepared for the repository root: first launch installs dependencies, then starts Vite on `127.0.0.1:5173` and opens the browser; if already running it only opens the browser. README documents it.
- Stage 25 approved: move the definition editor above playback as a remembered accordion, collapsed on first use, shown only after audio load. Collapsed heading shows random placement on the right; expanded hides that button and keeps the existing inner button. Random defaults become 10–20 seconds. Replacement confirmation is skipped only for the exact untouched initial layout. No quick mode.
- Stage 26 approved: add a subtle `無音区間はなるべく停止する` checkbox right of random placement in both collapsed heading and expanded inner action row; expanded action row becomes right-aligned. Checked exactly when silence threshold is -35 dB; checking sets -35, unchecking returns to automatic/null. No separate boolean.

### 2026-12-26 Stage 26: Silence-stop shortcut beside random placement

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Added the subtle checkbox beside the collapsed random-placement button and in the right-aligned expanded action row.
  - Derived its checked state strictly from `settings.silenceThresholdDb === -35`; checking sets -35 dB and unchecking sets automatic/null.
  - Reused the existing generator setting so persistence, project save, analysis/motion regeneration, and CSV export continue through the existing settings path.
  - Updated the Japanese README.
- Files changed:
  - `README.md`
  - `docs/STATE.md`
  - `src/index.css`
  - `src/ui/App.tsx`
  - `src/ui/DefinitionEditor.tsx`
  - `src/ui/silenceStopShortcut.test.ts`
  - `src/ui/silenceStopShortcut.ts`
- Tests run:
  - `npm test`
  - `npm run build`
  - `git diff --check`
- Test results:
  - `npm test`: passed — 16 test files, 127 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - `git diff --check`: passed
- Browser verification:
  - Not performed. The accessible desktop browser window showed unrelated user content, and no Sumire app page was available through Computer Use.
- Known issues / owner verification:
  - Verify collapsed/expanded checkbox placement and styling, right alignment of the expanded action row, and narrow-width wrapping without overlap.
  - Verify threshold synchronization both ways: only -35 dB is checked; checking overwrites another value; unchecking returns to automatic/empty; manual -35, another value, and clearing update the checkbox.
  - Verify changing the threshold updates motion regeneration and CSV export without changing per-definition `silenceMoves`, placements, random settings, or analysis source.
  - Stage 24 native file-dialog and Stage 25 accordion browser acceptance remain pending.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Complete the listed Stage 26 browser checks and pending Stage 24–25 acceptance, then choose the next task.

### 2026-12-26 Stage 25: Collapsible definition editor above playback

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Moved the definition editor above playback and wrapped its existing content in an accessible, persisted accordion that starts collapsed.
  - Kept the editor mounted while collapsed so selection, random pool, length range, and duplicate setting survive toggling.
  - Added a collapsed-heading random-placement button using the same current settings as the expanded button.
  - Changed the random placement minimum default to 10 seconds and kept the maximum at 20 seconds.
  - Made replacement confirmation depend on whether current definition IDs and boundaries match the generated initial layout; Undo continues to record the previous placements.
  - Updated the Japanese README.
- Files changed:
  - `README.md`
  - `docs/STATE.md`
  - `src/blocks/blocks.test.ts`
  - `src/blocks/definitions.ts`
  - `src/index.css`
  - `src/ui/App.tsx`
  - `src/ui/DefinitionEditor.tsx`
  - `src/ui/definitionEditorAccordion.test.ts`
  - `src/ui/definitionEditorAccordion.ts`
- Tests run:
  - `npm test`
  - `npm run build`
  - `git diff --check`
- Test results:
  - `npm test`: passed — 15 test files, 125 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - `git diff --check`: passed
- Browser verification:
  - Not performed. The accessible Computer Use browser inventory had no Sumire app page; the available Chrome windows were unrelated user tabs.
- Known issues / owner verification:
  - At desktop and narrow widths, verify the section is above playback, first-use collapse, persisted state after reload, and that only the appropriate random button is visible in each state.
  - Verify selected definition and random settings survive collapse/reopen, first random placement skips confirmation, the next non-initial replacement confirms, and Undo restores the initial placements.
  - Stage 24 native Chrome/Edge file-picker and save-dialog acceptance listed below remains pending.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Complete Stage 25 browser acceptance and the pending Stage 24 native browser checks, then choose the next task.

### 2026-12-26 Stage 24: Save CSV and project beside the audio file

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Retained a session-only audio file handle after successful picker or drag-and-drop audio loads; project/reference handles are not associated with the loaded audio.
  - Added Chromium open/save picker support with the existing input/download fallbacks, actual saved-name success messages, and cancellation/write-error handling.
  - Added the default-on timestamp setting to persisted and project settings, with legacy defaulting and strict boolean validation.
  - Added local-time CSV/project filenames and documented the save behavior in the Japanese README.
- Files changed:
  - `README.md`
  - `docs/STATE.md`
  - `src/index.css`
  - `src/project/exportFile.test.ts`
  - `src/project/exportFile.ts`
  - `src/project/fileIntake.test.ts`
  - `src/project/fileIntake.ts`
  - `src/project/project.test.ts`
  - `src/project/types.ts`
  - `src/ui/App.tsx`
- Tests run:
  - `npm test`
  - `npm run build`
  - `git diff --check`
- Test results:
  - `npm test`: passed — 14 test files, 118 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - `git diff --check`: passed
- Browser verification:
  - The local app loaded in Chromium and both File System Access picker APIs were present.
  - The integrated browser could not control the native file picker; no native picker/save workflow is claimed as verified.
- Known issues / owner verification:
  - In Chrome or Edge, verify audio picker and drag-and-drop handle retention, including mixed audio/project/reference drops and failed/project-only/reference-only intake.
  - Verify CSV/project dialogs start beside the audio and show the timestamp-on/off suggested names; test cancel, actual saved-name reporting, write/permission errors, timestamp-off overwrite confirmation, and ordinary-download fallback without an audio handle or API.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Superseded by the Stage 25 task; the listed native browser acceptance checks remain pending.

### 2026-12-24 Stage 23: Definition editor usability and frequency controls

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Right-aligned definition file actions; export uses the primary pill and import remains secondary.
  - Replaced up/down buttons with drag-handle reordering and a visible drop indicator.
  - Added confirmed built-in reset and added rest/reversal frequency and jitter controls.
  - Consolidated legacy long/fine patterns to reversal and migrated legacy count/interval fields.
  - Updated built-in defaults and motion/rest scheduling to use frequency controls.
- Tests run:
  - `npm test`
  - `npm run build`
- Test results:
  - `npm test`: passed — 13 test files, 107 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser smoke: confirmed drag handles, frequency hints, built-in reset, 200-definition narrow layout, and right-aligned file-action area.
- Known issues:
  - Browser drag/drop, reset, narrow layout, and 200-definition interaction require final smoke validation.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Real-device tuning and owner feedback.

### 2026-12-24 Stage 22: Direction-colored generated speed curve

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Added per-pixel-column aggregation of left, right, mixed, and stopped generated-motion states.
  - Colored left-only columns green (`#16A34A`), right-only red (`#DC2626`), mixed active columns dark yellow (`#A16207`), and stopped-only columns gray (`#A8A29E`).
  - Replaced the orange generated fill with a neutral translucent pale-violet fill.
  - Batched contiguous canvas segments by direction class instead of rendering per-frame color paths.
  - Updated the waveform legend for left, right, mixed, stopped, and pink reference semantics.
  - Added focused unit coverage for left-only, right-only, mixed, stopped-only, active-plus-stopped, and contiguous batching.
- Files changed:
  - Added `src/ui/speedCurveColumn.ts` and tests
  - Updated `src/ui/Waveform.tsx`, `src/index.css`, and `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser smoke check with a synthetic WAV and reference CSV
- Test results:
  - `npm test`: passed — 13 test files, 99 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser: the generated legend showed left/green, right/red, mixed/dark-yellow, and stopped/gray; narrow-width layout remained without overflow; reference CSV loaded in its pink read-only solid-curve mode.
- Known issues:
  - Browser playback automation was unavailable for real device/audio playback in this environment.
  - Zoomed reversals and zoomed-out mixed columns should receive a final visual check on a real motion-heavy track.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Real-device motion visual/tactile tuning and owner feedback.

#### 2026-12-24 Stage 22 follow-up: generated-curve continuity

- Root cause:
  - The pixel aggregation only observed trace samples that fell directly inside a column. Sparse 100 ms samples could leave visible columns empty at high zoom, and 1–2 px direction alternation could become fragmented or dashed at intermediate zoom.
- Fix:
  - Added hold-preceding trace aggregation for every viewport pixel column, with nearest available trace clamping at both viewport edges.
  - Aggregated minimum/maximum speed and left/right active flags in O(width + trace) work.
  - Merged 1–2 px direction runs into surrounding or mixed classes.
  - Added adjacent-run overlap, round joins/caps, and continuous neutral envelope coverage.
- Test coverage:
  - Sparse high-zoom samples, alternating 1–2 px runs, mixed/separated transitions, and continuous column coverage.
- Browser check:
  - Verified high zoom, intermediate zoom, full-track legend, stopped sections, narrow layout, and pink reference overlay.
- Known issues:
  - Real-device reversal timing and direction feel still require owner/device checking.

### 2026-12-24 Stage 21: Pale-violet light theme

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Introduced semantic light-theme CSS tokens and set `color-scheme: light` with a matching HTML meta value.
  - Replaced the OS-dependent dark override and canvas branches with a single pale-violet light palette.
  - Applied near-white panels, lavender borders, deep-violet ink, restrained radii, and the local serif Sumire wordmark.
  - Converted primary file/output/random-placement actions to pills and editing/definition/table controls to 3 px or restrained square radii.
  - Removed dark blue, blue glow, oversized rounded cards, and mixed dark-mode overrides.
  - Preserved orange generated curves and pink reference curves; added light-surface text contrast for definitions.
- Files changed:
  - Updated `src/index.css`, `src/ui/Waveform.tsx`, `src/ui/BlockLane.tsx`, `src/ui/format.ts`, `index.html`, and `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser smoke check with OS dark preference emulated
- Test results:
  - `npm test`: passed — 12 test files, 93 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser: `color-scheme: light`, pale-violet background remained under OS dark preference; 200-definition content loaded and the desktop view remained light. Narrow-width overflow was identified in the definition grid and fixed with a one-column breakpoint.
- Known issues:
  - Final screenshots at loaded/playing/reference/error/disabled/200-definition states should be retained as visual QA; browser automation covered the theme and 200-definition narrow breakpoint, but real playback was unavailable in this environment.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Real-device tuning and owner visual feedback.

### 2026-12-24 Stage 20: Random placement length range

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Replaced the random-placement fixed-length input with whole-second minimum and maximum inputs.
  - Set defaults to 5 seconds minimum and 20 seconds maximum.
  - Added inclusive 1-second uniform length drawing and fixed-length behavior when bounds are equal.
  - Added automatic range correction: raising the minimum above the maximum raises the maximum; lowering the maximum below the minimum lowers the minimum.
  - Preserved the equal-probability definition pool, no-consecutive default, allow-duplicates option, disabled state below two selections, confirmation, redraw, remainder, and Undo.
- Files changed:
  - Updated `src/blocks/definitions.ts`, `src/ui/DefinitionEditor.tsx`, `src/ui/App.tsx`, `src/blocks/blocks.test.ts`, `README.md`, and `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
- Test results:
  - `npm test`: passed — 12 test files, 93 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser smoke check: defaults 5/20 displayed; editing minimum to 25 raised maximum to 25; editing maximum to 10 lowered minimum to 10; equal 10/10 remained fixed-length; variable redraw produced different 5–20-second layouts; the 47-second track retained a 2-second/3-second remainder; Undo restored the preceding layout.
- Known issues:
  - Real-device motion feel, rest packing, preset feel, and random-placement usefulness remain external tuning questions.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Real-device tuning and owner feedback.

### 2026-12-24 Stage 19: Integration acceptance and cleanup

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Removed the temporary semantic `BlockType`/`changeBlockType` placement adapter. Placements now reference stable `definitionId` values only.
  - Removed obsolete excitement-speed analysis and the old excitement scoring module.
  - Unified UI labels, block table, waveform, statistics, reference conversion, project parsing, and playback lookup around definition IDs.
  - Verified the full stage-18 workflow remains buildable with pattern-based motion, seeded jitter, silence behavior, and synchronous CSV export.
- Files changed:
  - Removed old semantic block type exports and excitement module; updated block types/editing/project/reference/stats/UI/test surfaces
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser smoke check on a synthetic 47-second WAV
- Test results:
  - `npm test`: passed — 12 test files, 91 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser: confirmed initial 20/20/20/20/10/10 layout, definition-name propagation into placements/waveform/table, 200-definition import and selector population, random placement with duplicate option/remainder/redraw/Undo, seed reroll, old-project rejection without placement corruption, reference-CSV conversion, and CSV/project export feedback.
- Known issues:
  - Real-device motion feel and Dankelheit attachment/direction behavior remain external.
  - Rest packing/count reduction needs real-track tuning.
  - Initial preset feel (tease/normal/climax/finish speeds and rests) needs real-device evaluation.
  - Random-placement usefulness and placement-length defaults need owner feedback.
- Decisions needing human confirmation:
  - None before real-device tuning.
- Next recommended task:
  - Real-device tuning and feedback; no design redesign or later implementation stage is specified.

### 2026-12-24 Stage 18: Block definition editor and settings-file UI

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Added the definition list/editor with name, color, pattern, pattern-specific fields, rest settings, and silence behavior.
  - Replaced semantic placement selection with a definition-name/color selector backed by stable IDs.
  - Added create, duplicate, reorder, delete, and confirmed force-delete/stop-placement replacement.
  - Added block-settings JSON export/import UI with complete validation and missing-placement confirmation.
  - Added random placement with equal-probability pool selection, default 15-second length, whole-track replacement, final remainder, no-consecutive default, duplicate option, redraw, and Undo.
  - Preserved the waveform, viewport, playback/simulation, reference CSV, unified intake, and existing split/merge/delete operations.
- Files changed:
  - Added `src/ui/DefinitionEditor.tsx`
  - Updated `src/blocks/definitions.ts`, `src/ui/BlockLane.tsx`, `src/ui/Waveform.tsx`, `src/ui/App.tsx`, `src/index.css`, random-placement tests, and `README.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser smoke check in the local Vite app
- Test results:
  - `npm test`: passed — 12 test files, 93 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser: loaded a synthetic 47-second WAV; edited and duplicated a definition; confirmed force deletion replaced placements with stop; random placement produced a 10/10/10/10/7 layout, redraw remained available, and Undo enabled. Settings import replaced the five built-in definitions and removed orphaned custom references.
- Known issues:
  - The 200-definition selector is usable by scroll/list, but browser automation did not fill 195 additional definitions in this pass.
  - Stage 19 is still required to remove transitional semantic block adapters and perform full workflow acceptance.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Implement Stage 19 — integration acceptance and cleanup.

### 2026-12-24 Stage 17: Pattern motion engine

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Replaced the old excitement/load/ramp/direction motion pipeline with deterministic pattern generation from placements and block definitions.
  - Implemented long rotation, fine reversal, stop + rotation, acceleration/deceleration, and constant-speed patterns.
  - Implemented scheduled rests with ±20% jitter, packing/count reduction, placement-boundary reset, and per-definition silence pause/continue behavior.
  - Preserved the built-in finish fixed 3-second reversal interval; finish has no scheduled rest.
  - Changed generated speed validation to 0 or 1–100 and updated export/simulation/statistics compatibility.
  - Removed obsolete stimulation-load, direction-maintenance, ramp, excitement-speed, and old settings fields/functions.
- Files changed:
  - Rewrote `src/motion/renderMotion.ts`
  - Deleted old motion helper modules and updated settings/export/playback/tests
- Tests run:
  - `npm test`
  - `npm run build`
- Test results:
  - `npm test`: passed — 12 test files, 90 tests
  - `npm run build`: passed — TypeScript check and Vite production build
- Known issues:
  - Stage 18 UI still uses temporary semantic-type/`definitionId` compatibility; the adapter remains marked for removal by Stage 19.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Implement Stage 18 — block definition editor and settings-file UI.

### 2026-12-24 Stage 16: Stimulation block definition model and persistence

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Added stable-ID block definitions with built-in stop, tease, normal, climax, and finish presets, adjustable pattern/rest fields, the 200-definition limit, and built-in deletion protection.
  - Added core add, duplicate, update, reorder, delete, and force-delete/stop-placement replacement operations.
  - Changed the initial placement layout to stop 20%, tease 20%, normal 20%, climax 20%, finish 10%, stop 10%.
  - Added validated block-settings JSON export/import and browser persistence for definitions.
  - Changed project JSON to version 2 with embedded definitions; version 1 projects are rejected clearly.
  - Kept the existing UI/motion path buildable through the temporary `definitionId` plus `type` adapter. This adapter is marked for removal by Stage 19.
- Files changed:
  - Added `src/blocks/definitions.ts`
  - Updated block types/defaults/edit operations, project types/serialization, app persistence/project export, and related tests and UI climax compatibility
- Tests run:
  - `npm test`
  - `npm run build`
- Test results:
  - `npm test`: passed — 12 test files, 96 tests
  - `npm run build`: passed — TypeScript check and Vite production build
- Known issues:
  - The old semantic `BlockType`/motion path is still retained behind a temporary adapter until Stage 19. Stage 17 must replace it with pattern-based motion.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Implement Stage 17 — pattern motion engine and old-parameter removal.

### 2026-12-24 Stage 15 follow-up: analysis source reaching generated output

- Agent/tool: Copilot SDK in VS Code
- Root cause:
  - The shared browser tab still showed the prior `主チャンネル` UI and its Vite server was disconnected. It was stale and did not represent the current Stage 15 app.
  - On a refreshed current app, `analysisSource` updates analysis synchronously; the selected frames flow into generated motion, statistics, simulation, and synchronous CSV export. No runtime defect reproduced, so no application behavior was changed.
- Completed:
  - Added an end-to-end alternating-channel regression test that loads both persisted settings and project settings, then verifies selected-channel voice activity, generated frame speeds, statistics, playback simulation state, and different CSV output for combined/left/right.
  - Browser-checked combined → left → right → combined with no debounce wait. Voice activity and generated motion statistics/curve changed immediately for each source and returned to the combined result when switched back.
- Files changed:
  - Updated `src/project/project.test.ts` and `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser check with a temporary local WAV containing alternating left-only and right-only speech
- Test results:
  - `npm test`: passed — 12 test files, 91 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser check: combined 93.8% voice activity / 100.0% active motion; left 50.0% / 68.8%; right 43.8% / 56.3%; switching back restored the combined values immediately. Blocks and playhead remained unchanged.
- Known issues:
  - None reproduced after refreshing the current app.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Await the next user-specified implementation stage.

### 2026-12-24 Stage 15: Stereo waveform lanes and analysis source

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Stereo audio displays independent left and right waveform lanes; mono audio displays one lane. The long-track overview uses the larger channel envelope so activity on either side remains visible.
  - Added a persisted `analysisSource` setting with combined (default), left-only, and right-only options. The selector affects automatic analysis and generated motion, not waveform visibility or playback.
  - Combined analysis uses non-cancelling channel RMS/peak values and ORs per-channel voice activity. Simultaneous activity contributes to excitement only in combined mode.
  - Left/right modes derive voice activity, loudness, continuity, and excitement only from the selected channel.
  - Legacy `mainChannel: auto/left/right` settings and project files migrate to `analysisSource: combined/left/right`; invalid legacy/new values remain rejected. New settings and project exports use `analysisSource`.
  - Updated Japanese README usage instructions.
- Files changed:
  - Updated `src/audio/analyze.ts`, `src/audio/audio.test.ts`, `src/audio/excitement.ts`, `src/audio/types.ts`, `src/csv/exportMotion.test.ts`, `src/project/project.test.ts`, `src/project/types.ts`, `src/ui/App.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/Waveform.tsx`, `README.md`, and `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser check with a temporary local stereo WAV containing separate left-only and right-only speech intervals
- Test results:
  - `npm test`: passed — 12 test files, 90 tests
  - `npm run build`: passed — TypeScript check and Vite production build
  - Browser check: both waveform lanes rendered with L above R; combined analysis showed 50.0% voice activity and left/right modes each showed 25.0%. Switching sources updated generated statistics while preserving the block partition. The selected source remained `right` after reload and audio reload.
- Known issues:
  - No Stage 15 issues identified.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Await the next user-specified implementation stage.

## Last completed work

### 2026-12-24 Stage 14 follow-up: repeatable overview-frame dragging

- Agent/tool: Copilot SDK in VS Code
- Root cause and fix:
  - The overview used pointer capture but relied on implicit release and did not clear drag state on `lostpointercapture`. This left an incomplete cleanup path if capture ended outside the normal pointer-up flow.
  - Explicitly release capture on pointer-up/cancel and clear the matching pointer state on lost capture. Frame drags now only pan; unmoved overview clicks still center.
  - Main-waveform range/seek handlers are not attached to the overview. The overview map now uses a default cursor, while its frame uses grab/grabbing.
- Completed:
  - Browser-checked zoom followed by three alternating left/right frame drags. Every drag moved the viewport; capture was released after each. Seeking, selection, and blocks remained unchanged.
  - Verified click-to-center remains functional and the cursor states are default/grab/grabbing.
- Files changed:
  - Updated `src/ui/Waveform.tsx`, `src/index.css`, `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser test with a temporary synthetic long WAV
- Test results:
  - `npm test`: passed — 12 test files, 80 tests
  - `npm run build`: passed — `tsc --noEmit` clean, Vite production build succeeded
  - The reported first-only failure was not reproducible in the shared browser before hardening; the repeated sequence passed after explicit lifecycle cleanup.
- Known issues:
  - None related to overview interactions.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - No implementation stage is currently specified; await the next requested task.

### 2026-12-24 Stage 14 visual follow-up: integrated block label boundaries

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Removed visible boundary grips and hover stripes from the integrated label bar; the boundary hit area remains transparent and draggable.
  - Added visual spacing between label chips and retained a distinct selected-block outline, rounded corners, labels, and playhead.
  - README instructions did not need changes because this visual-only adjustment does not change operation.
- Files changed:
  - Updated `src/ui/Waveform.tsx`, `src/index.css`, `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser screenshot and boundary-drag check using a temporary synthetic long WAV
- Test results:
  - `npm test`: passed — 12 test files, 80 tests
  - `npm run build`: passed — `tsc --noEmit` clean, Vite production build succeeded
  - Browser check: block labels `#1 焦らし`, `#2 通常`, and `#3 フィニッシュ` displayed without visible vertical divider/grip marks; dragging a boundary still resized the adjacent blocks.
- Known issues:
  - None related to this visual fix.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - No implementation stage is currently specified; await the next requested task.

### 2026-12-24 Stage 14 follow-up: viewport pan and small UI fixes

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Shift+wheel over the overview or main waveform now pans horizontally by a fraction of the current viewport duration, clamps to track bounds, and pauses playback follow. Plain wheel continues to zoom.
  - Verified overview-frame drag moves the viewport without triggering click-centering, seeking, range selection, or block editing.
  - Removed full-height divider lines between integrated blocks while retaining short boundary grips and drag hit targets.
  - Styled Undo light blue with readable light/dark and disabled states.
  - Updated Japanese README instructions for Shift+wheel panning.
- Files changed:
  - Updated `src/ui/waveformViewport.ts`, `src/ui/waveformViewport.test.ts`, `src/ui/Waveform.tsx`, `src/index.css`, `README.md`, `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser smoke test using a temporary synthetic long WAV
- Test results:
  - `npm test`: passed — 12 test files, 80 tests
  - `npm run build`: passed — `tsc --noEmit` clean, Vite production build succeeded
  - Browser smoke test: frame drag shifted the viewport by the expected map-relative amount, preserving duration and leaving playback position/selection unchanged; Shift+wheel panned on both overview and waveform without changing duration or page scroll; plain wheel zoomed.
- Known issues:
  - Playback-follow timing and theme appearance still have no browser-automated coverage.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - No implementation stage is currently specified; await the next requested task.

### 2026-12-24 Stage 14: Waveform viewport, integrated blocks, and reference emphasis

- Agent/tool: Copilot SDK in VS Code
- Completed:
  - Added a full-track overview map for tracks longer than 10 minutes and retained the initial full-track viewport.
  - Added pointer-centered wheel zoom on the overview/main waveform, overview click-centering, draggable viewport frame, track-bound clamping, and a 10-second minimum view.
  - Kept viewport coordinates consistent across waveform/speed curves, selection, block labels, boundary resizing, seeking, and playhead.
  - Added playback follow when the playhead exits the viewport. Overview/manual wheel interaction pauses follow until playback leaves and re-enters the viewport; seeking or starting playback resumes follow.
  - Moved rounded, muted-color block regions and numbered Japanese labels into the waveform, with a larger current-block label and distinct selection/boundary/playhead indicators. Block controls and list remain below; the separate visual lane was removed.
  - Reference CSV is shown as a solid pink curve alone before conversion; after conversion, generated motion is orange solid and reference motion is pink dashed.
  - Updated Japanese README instructions for long-track navigation, integrated blocks, follow behavior, and reference-curve emphasis.
- Files changed:
  - Added `src/ui/waveformViewport.ts`, `src/ui/waveformViewport.test.ts`
  - Updated `src/ui/Waveform.tsx`, `src/ui/BlockLane.tsx`, `src/ui/App.tsx`, `src/index.css`, `README.md`, `docs/STATE.md`
- Tests run:
  - `npm test`
  - `npm run build`
  - Browser smoke test using a temporary synthetic 10:01 WAV and temporary reference CSV
- Test results:
  - `npm test`: passed — 12 test files, 79 tests
  - `npm run build`: passed — `tsc --noEmit` clean, Vite production build succeeded
  - Browser smoke test: overview appeared with integrated blocks; wheel zoom and overview click moved the viewport; zoomed block-boundary dragging updated the correct block time; waveform click sought to the viewport time; no browser console errors; reference legend changed from reference-only to generated-plus-reference after conversion.
- Known issues:
  - Browser interaction checks were manual smoke tests; viewport helper logic has unit tests, but browser automation does not yet cover overview-frame dragging, playback-follow timing, or both theme appearances.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - No implementation stage is currently specified; await the next requested task.

### 2026-12-23 Stage 13: Block-type dropdown color inside control

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Replaced the native block-type `<select>` and external swatch with an accessible custom listbox.
  - Closed control contains the block swatch, Japanese selected label, and chevron.
  - Open menu shows every block type with an internal muted warm swatch.
  - Added mouse click, outside click, Escape, Tab, Enter/Space, and ArrowUp/ArrowDown behavior.
  - Preserved existing block change behavior and Undo history.
  - Menu is positioned above/over the block table and is not constrained by table scrolling.
- Files changed:
  - Added `src/ui/blockTypeDropdown.ts`, `src/ui/blockTypeDropdown.test.ts`
  - Updated `src/ui/BlockLane.tsx`, `src/index.css`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 11 test files, 73 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - No browser-level visual automation was run; menu behavior is covered by logic tests and build validation.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Implement Stage 14 from `docs/IMPLEMENTATION_PLAN.md`.

### 2026-12-23 Stage 12: Reference CSV, privacy note, and footer

- Agent/tool: Copilot Fusion Standard
- Reference conversion follow-up:
  - Stopped intervals shorter than 4 seconds are filled with the surrounding active block type only when active motion exists on both sides.
  - Short stopped intervals at the beginning or end of the track remain stop blocks.
  - Stopped intervals of 4 seconds or longer remain stop blocks.
  - Added realistic 2.0-second, 3.2-second, and 5.0-second rest fixtures plus 3-second intro/outro fixtures.
- Completed:
  - Added `.csv` classification and mixed audio/project/reference intake decisions.
  - Added tolerant UFOSA reference parsing, warnings, coverage/statistics, source lookup, and read-only simulation source toggling.
  - Drew a muted reference speed curve on the waveform.
  - Added approximate reference-to-block conversion with confirmation and Undo protection.
  - Added exact local-processing privacy note under the header description.
  - Added a package-version-driven horizontal footer with repository link.
- Files changed:
  - Added `src/csv/referenceCsv.ts`, `src/csv/referenceCsv.test.ts`
  - Updated unified file intake/tests, `src/ui/App.tsx`, `src/ui/Waveform.tsx`, `src/index.css`, `vite.config.ts`, `tsconfig.json`, `src/appInfo.ts`, `README.md`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 10 test files, 71 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Reference block conversion is approximate and intentionally does not preserve exact rest/direction behavior.
  - Browser codec support and real-device direction/attachment verification remain external constraints.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Implement Stage 13 from `docs/IMPLEMENTATION_PLAN.md`: custom block-type dropdown with color swatches inside the closed control and every option.

### 2026-12-23 Stage 11: GUI refinement and branding

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Removed reset-to-default block controls; reloading audio remains the intended restart action.
  - Changed default blocks to 30% tease / 30% normal / 40% finish and updated tests/default documentation.
  - Removed block-label text shadow.
  - Moved split-at-playhead and stop-at-playhead actions into the editing-control row and placed Undo at the far right.
  - Kept playback controls above the waveform/block visualizer and editing controls below it.
  - Made the block table scroll area vertically resizable while preserving a 200 px default height.
  - Added a block-type color swatch beside the selected type dropdown.
  - Added the logo, violet `Sumire` title, softer subtitle, favicon links, and document title.
- Files changed:
  - Updated `src/appInfo.ts`, `src/appInfo.test.ts`, `src/blocks/types.ts`, `src/blocks/defaultBlocks.ts`, `src/blocks/blocks.test.ts`, `src/csv/csv.test.ts`, `src/ui/App.tsx`, `src/ui/BlockLane.tsx`, `src/index.css`, `index.html`, `README.md`, and relevant docs.
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 9 test files, 62 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Real-device motion feedback and Dankelheit attachment/direction verification remain future tuning work.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Stage 12 is complete; no implementation stage is specified after it.

### 2026-12-23 Stage 10: Feedback acceptance and documentation

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Verified Stages 7–9 integrate through the existing local editing workflow: unified intake, playback/simulation, seed reroll, project restore, and synchronous CSV export.
  - Added backward compatibility for legacy project JSON and persisted settings that omit `motionSeed`; missing seeds normalize to default seed `1`.
  - Kept strict validation for a present `motionSeed`, rejecting invalid type, negative values, and values above 4294967295.
  - Added missing-seed project and persisted-settings tests.
  - Refined block-only colors to a muted warm palette:
    - stop: `#9A9A94`
    - tease: `#F2C8A8`
    - normal: `#E8A06F`
    - finish: `#C87579`
  - Applied block text and badge colors consistently, with warm selected-table styling and preserved waveform colors.
  - Updated the Japanese root README with playback, simulation, drag/drop project loading, seed reroll, and legacy-seed compatibility notes.
  - Did not add context assist or attachment-coefficient controls.
- Files changed:
  - Updated `src/project/types.ts`, `src/project/serializeProject.ts`, `src/project/project.test.ts`, `src/ui/format.ts`, `src/ui/BlockLane.tsx`, `src/index.css`, `README.md`, `docs/STATE.md`, `docs/DECISIONS.md`, `docs/PDCA.md`, `docs/SPEC.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 9 test files, 62 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Browser codec support may still prevent playback for some analyzable compressed formats.
  - Dankelheit direction/attachment behavior should be confirmed by real-device checking.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Real-track parameter tuning or a separately requested new feature.

### 2026-12-23 Stage 9: Seeded motion variation

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Added a deterministic seeded PRNG and persisted `motionSeed` setting/project field.
  - Added settings UI for seed editing and rerolling.
  - Varied stimulation-load thresholds per rest cycle within ±20%.
  - Varied forced-rest duration around the configured guide; the implementation uses 1.2–3.2 seconds and stays concentrated near the guide.
  - Varied target direction holds within ±35% with occasional longer holds while preserving the 1.0-second hard minimum.
  - Added small seeded ±2 speed/ramp offsets at existing ramp ticks, clamped by existing speed limits.
  - Preserved stop blocks, silence behavior, validation, and synchronous export regeneration.
  - Added same-seed, different-seed, rest-duration, and invariant tests.
  - Did not implement Stage 10 acceptance/documentation or any new playback/context feature.
- Files changed:
  - Added `src/motion/seededRandom.ts`
  - Updated `src/project/types.ts`, `src/project/project.test.ts`, `src/ui/SettingsPanel.tsx`, `src/index.css`, `src/motion/restScheduler.ts`, `src/motion/directionScheduler.ts`, `src/motion/ramp.ts`, `src/motion/motion.test.ts`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 9 test files, 60 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Stage 10 full workflow acceptance and final user-documentation verification remain pending.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Stage 10 in `docs/IMPLEMENTATION_PLAN.md`: feedback acceptance and documentation.

### 2026-12-23 Stage 8: Integrated playback and motion simulation

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Retained the loaded local file through a browser object URL for playback and revoked it on replacement/unmount.
  - Added play/pause, ±5-second seek, seek bar, playback-rate selection, and selected-range loop.
  - Added synchronized playhead lines across the waveform and block lane.
  - Added a center-origin signed speed meter: direction 0 is positive/right and direction 1 is negative/left.
  - Added current direction, speed, block type, rest/stop state derived from playback time and latest generated motion.
  - Added waveform short-click seek versus drag-range selection.
  - Added split-at-playhead and easy stop conversion for playhead or selected range.
  - Added playback-unavailable messaging when a locally analyzable file cannot be played by the browser.
  - Throttled playhead state updates to avoid animation-frame-rate React rerenders.
  - Did not implement seeded motion variation or Stage 10 documentation acceptance.
- Files changed:
  - Added `src/motion/playback.ts`, `src/motion/playback.test.ts`
  - Updated `src/ui/App.tsx`, `src/ui/Waveform.tsx`, `src/ui/BlockLane.tsx`, `src/index.css`, `README.md`, `docs/SPEC.md`, `docs/DECISIONS.md`, `docs/PDCA.md`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 9 test files, 58 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Playback availability depends on browser media support; analysis/export remain available on decode-only formats.
  - Seeded bounded rest/reversal/speed variation remains deferred to Stage 9.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Stage 9 in `docs/IMPLEMENTATION_PLAN.md`: seeded motion variation.

### 2026-12-23 Stage 7: Unified file intake

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Added shared file classification for audio, project JSON, and unsupported files using extensions and MIME types.
  - Updated the drop zone to accept project JSON alone and mixed audio/project JSON drops.
  - Project-only drops restore pending projects or restore against currently loaded matching audio.
  - Mixed drops parse and validate project JSON before decoding audio, then restore blocks/settings after duration validation.
  - Unsupported drops now identify supported audio formats and project JSON in one friendly Japanese message.
  - Kept existing dedicated audio and project file pickers working.
  - Added unit tests for classification and mixed-file intake decisions.
- Files changed:
  - Added `src/project/fileIntake.ts`, `src/project/fileIntake.test.ts`
  - Updated `src/ui/App.tsx`, `README.md`, `docs/SPEC.md`, `docs/DECISIONS.md`, `docs/PDCA.md`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 8 test files, 56 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Project JSON dropped together with audio is validated, but project JSON content is parsed only after file classification.
  - No playback/playhead or seeded motion variation was implemented; those remain Stage 8 and Stage 9.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Stage 8 in `docs/IMPLEMENTATION_PLAN.md`: integrated playback and motion simulation.

### 2026-12-23 Stage 6 review fixes

- Agent/tool: Copilot Fusion Standard
- Completed:
  - CSV export now regenerates motion synchronously from the current analysis, blocks, and settings instead of using debounced motion state.
  - Export validates blocks/settings, regenerated motion events, and serialized CSV text before invoking browser download.
  - Added strict settings validation for `mainChannel`, `outputSuffix`, numeric fields, and silence threshold types.
  - Persisted settings now require a complete valid settings object; invalid JSON or settings fall back to defaults safely.
  - Imported project settings are rejected when invalid, including invalid `mainChannel` or non-string `outputSuffix`.
  - Updated stale Stage 5/Stage 6 UI labels to MVP/completed wording.
- Files changed:
  - Added `src/csv/exportMotion.ts`, `src/csv/exportMotion.test.ts`
  - Updated `src/project/types.ts`, `src/project/project.test.ts`, `src/ui/App.tsx`, `src/ui/SettingsPanel.tsx`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 7 test files, 53 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - No remaining Stage 6 review issues identified.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Real-track feedback/tuning or a separately requested future enhancement.

### 2026-12-23 Stage 6: Export, project files, and MVP acceptance

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Added CSV download using the existing serializer and final motion validation.
  - Added configurable output suffix behavior and safe fallback `_UFO`.
  - Added project JSON export/import with audio metadata, blocks, and settings.
  - Added project import recovery: when audio is not loaded yet, the matching audio can be selected afterward to restore blocks/settings; if already loaded, duration must match within 0.1 seconds.
  - Added settings persistence in browser `localStorage`; persistence failures do not prevent the current session.
  - Added clear unsupported, undecodable, invalid-project, duration-mismatch, and invalid-motion errors.
  - Added live MVP acceptance indicators and export feedback.
  - Updated README usage and project structure.
  - Fixed Stage 5 agent/tool name to `Copilot Fusion Standard`.
  - Fixed numeric inputs to retain temporary empty/partial text and only update settings for finite numbers.
  - Changed speed visualization to a min/max per-pixel-column envelope so short rests remain visible on long tracks.
- Files changed:
  - Added `src/project/serializeProject.ts`
  - Updated `src/project/project.test.ts`, `src/ui/App.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/Waveform.tsx`, `src/index.css`, `src/audio/decode.ts`, `README.md`, `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 6 test files, 47 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Optional audio playback/playhead synchronization remains outside the MVP.
  - Dankelheit exact file-association behavior remains unconfirmed.
  - Project import validates and restores the project but does not embed or recover audio samples.
  - Settings validation warnings block export only for unsafe settings; block generation itself continues to clamp/safe-range motion.
- Decisions needing human confirmation:
  - None for Stage 6.
- Next recommended task:
  - User feedback/tuning from real audio, optionally followed by a future stage for playback synchronization or project-quality improvements.

### 2026-12-23 Stage 5: Editing GUI

- Agent/tool: Copilot Fusion Standard
- Completed:
  - Preserved the existing partial Stage 5 implementation on branch `wip/stage5` and completed it rather than replacing or resetting it.
  - Confirmed the existing GUI provides local audio loading, default block display, aligned waveform/speed/block views, block selection and type change, split/merge/delete actions, drag boundaries, waveform range selection, stop-range conversion, undo/reset controls, settings inputs, generated-motion statistics, and CSV validation feedback.
  - Fixed no-op block edits so split/type/merge/delete/range actions do not create unnecessary undo entries.
  - Made boundary-drag undo snapshot handling independent of React render timing.
  - Made waveform range completion calculate the final range directly from the pointer-up coordinates, avoiding stale selection state.
  - Cleared range selection on pointer cancellation.
  - Added comprehensive settings validation for silence, timing, rest, direction-hold, ramp, and speed values.
  - Safe generation bounds remain enforced by the existing motion layer.
  - Added synthetic settings-validation unit coverage.
  - Did not implement Stage 6 CSV export UI or project JSON export/import/persistence.
- Files changed:
  - Updated `src/ui/App.tsx`, `src/ui/BlockLane.tsx`, `src/ui/Waveform.tsx`, `src/ui/SettingsPanel.tsx`
  - Updated `src/project/types.ts`
  - Added `src/project/project.test.ts`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 6 test files, 44 tests
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Optional audio playback/playhead synchronization was not added; it remains optional for Stage 5 and was omitted to keep editing stable.
  - Exact Dankelheit CSV file-association rule remains unconfirmed.
  - Web Audio API fallback still decodes full non-WAV tracks into memory.
  - CSV export UI and project JSON save/load are intentionally deferred to Stage 6.
- Decisions needing human confirmation:
  - None for Stage 5.
- Next recommended task:
  - Stage 6 in `docs/IMPLEMENTATION_PLAN.md`: CSV export with configurable suffix, project JSON export/import, settings persistence, unsupported-audio error handling, final export validation, and README/MVP acceptance updates.

### 2026-12-23 Stage 4: Motion generation

- Agent/tool: Antigravity (Gemini Hydrogen)
- Completed:
  - Implemented block speed ranges and intensity modulation (`src/motion/intensity.ts`):
    - Base ranges: `stop` (0), `tease` (30–45), `normal` (40–60), `finish` (60–80).
    - Modulates speed using smoothed `excitement`, `blockProgress`, and `trackProgress`.
    - Reserves `20–29` only for weak teasing/intro and `81–90` only for clear finish peaks (`excitement >= 0.80` and `combined >= 0.78`); clamps all active output to `20–90`.
  - Implemented rest scheduling and unified stimulation-load model (`src/motion/restScheduler.ts`):
    - Enforces zero motion in `stop` blocks.
    - Bridges short speech gaps (`< silenceStopDurationSec`) at reduced speed and stops after the configured silence duration.
    - Applies one consistent stimulation-load curve across block types (`computeStimulationLoadRatePerSec`): higher speeds accumulate load faster and trigger rests sooner; low speeds (`<= 26`) and rests recover load; forced rests prefer phrase boundaries when approaching `stimulationLoadThreshold` and avoid leaving tiny `< 1.0 s` active blips before stops/track end.
  - Implemented speed ramping (`src/motion/ramp.ts`): smooth updates at `rampIntervalSec` (~0.4 s) intervals without 100 ms jitter, allowing immediate transitions at stop/rest and block boundaries while keeping normal output in `30–80`.
  - Implemented direction scheduling (`src/motion/directionScheduler.ts`): hard `>= 1.0 s` minimum hold, speed-aware target hold (longer at lower speeds, moderate in finish without frequent reversals), and preferred reversals at phrase boundaries, silence bridges, speed troughs, or block boundaries.
  - Implemented motion renderer (`src/motion/renderMotion.ts`): `generateMotion` orchestrates all layers, normalizes `MotionEvent[]`, validates output with `validateMotionEvents`, and computes `MotionStats` plus per-frame trace (`frameTrace`).
  - Added comprehensive synthetic scenario tests (`src/motion/motion.test.ts`).
  - Did not implement the full editing GUI, waveform editing, CSV export UI, or project persistence UI.
- Files changed:
  - Added `src/motion/intensity.ts`, `src/motion/restScheduler.ts`, `src/motion/ramp.ts`, `src/motion/directionScheduler.ts`, `src/motion/renderMotion.ts`, `src/motion/motion.test.ts`
  - Updated `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 5 test files, 41 tests (`src/appInfo.test.ts`: 1, `src/blocks/blocks.test.ts`: 12, `src/csv/csv.test.ts`: 11, `src/audio/audio.test.ts`: 6, `src/motion/motion.test.ts`: 11)
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Web Audio API fallback (`AudioContext.decodeAudioData`) for non-WAV formats (e.g., MP3/FLAC/M4A) decodes the full track into memory as float32 PCM before frame extraction; WAV files use incremental chunked parsing and do not retain PCM.
  - Exact Dankelheit CSV file-association rule is not confirmed.
  - Stimulation-load formula and threshold defaults are implemented with initial guides and will need user feedback tuning once full CSV export/playback is tested.
  - Waveform/block editing GUI, settings UI, statistics panel, and CSV/project export UI are not yet implemented.
- Decisions needing human confirmation:
  - None for Stage 4.
- Next recommended task:
  - Stage 5 in `docs/IMPLEMENTATION_PLAN.md` (`feat: add waveform and block editor`).

### 2026-12-23 Stage 3: Audio loading and analysis

- Agent/tool: Antigravity (Gemini Hydrogen)
- Completed:
  - Added audio analysis types (`src/audio/types.ts`).
  - Implemented incremental chunked WAV parser (`src/audio/wavParser.ts`): streams `Blob`/`File` in 512 KiB slices, supports PCM 8/16/24/32-bit, IEEE float 32/64-bit, and `WAVE_FORMAT_EXTENSIBLE` (PCM/float), handles arbitrary RIFF subchunks and odd-byte padding, and computes 100 ms RMS/peak frames without retaining decoded PCM in memory.
  - Implemented audio decoder entry (`src/audio/decode.ts`): uses the chunked WAV parser for WAV files and falls back to browser Web Audio API `AudioContext.decodeAudioData` for non-WAV formats (MP3, FLAC, M4A, OGG) or non-standard WAV subformats, extracting 100 ms frames and releasing the `AudioBuffer`.
  - Implemented voice activity detection and speech continuity (`src/audio/voiceActivity.ts`): track-relative noise floor estimation, hysteresis, hangover bridging, and manual `silenceThresholdDb` override.
  - Implemented smoothed excitement scoring (`src/audio/excitement.ts`): combines relative loudness, speech continuity, onset rise, simultaneous stereo activity, and track progress, smoothed over a ~6s window.
  - Implemented main-channel selection (`auto`, `left`, `right`) and full 100 ms frame analysis (`src/audio/analyze.ts`).
  - Updated `src/ui/App.tsx` and `src/index.css` with local file picker, drag-and-drop, main-channel selector, progress/error display, and analysis summary panel.
  - Added synthetic-WAV unit tests (`src/audio/audio.test.ts`).
  - Did not implement full block editing GUI, waveform editing, motion generation, CSV export, or final motion tuning.
- Files changed:
  - Added `src/audio/types.ts`, `src/audio/wavParser.ts`, `src/audio/decode.ts`, `src/audio/voiceActivity.ts`, `src/audio/excitement.ts`, `src/audio/analyze.ts`, `src/audio/audio.test.ts`
  - Updated `src/ui/App.tsx`, `src/index.css`
  - Removed `src/audio/.gitkeep`
  - Updated `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 4 test files, 30 tests (`src/appInfo.test.ts`: 1, `src/blocks/blocks.test.ts`: 12, `src/csv/csv.test.ts`: 11, `src/audio/audio.test.ts`: 6)
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Web Audio API fallback (`AudioContext.decodeAudioData`) for non-WAV formats (e.g., MP3/FLAC/M4A) decodes the full track into memory as float32 PCM before frame extraction, which may hit browser memory limits on very long compressed tracks; WAV files use incremental chunked parsing and do not retain PCM.
  - Exact Dankelheit CSV file-association rule is not confirmed.
  - Stimulation-load formula and threshold defaults need implementation and feedback tuning in Stage 4.
  - Motion generation, waveform/block editing GUI, and CSV/project export are not yet implemented.
- Decisions needing human confirmation:
  - None for Stage 3.
- Next recommended task:
  - Stage 4 in `docs/IMPLEMENTATION_PLAN.md` (`feat: generate motion from audio analysis`).

### 2026-12-23 Stage 2: Core domain logic

- Agent/tool: Antigravity (Gemini Hydrogen)
- Completed:
  - Added shared domain types and defaults:
    - `src/blocks/types.ts`: `BlockType`, `BlockSource`, `Block`, `BlockSuggestion` (future context-assist extension point), `BLOCK_TYPES`, `DEFAULT_BLOCK_RATIOS`.
    - `src/motion/types.ts`: `Direction`, `MotionEvent`, `SPEED_LIMITS`, `MIN_DIRECTION_HOLD_SEC`, `MIN_DIRECTION_HOLD_100MS`.
    - `src/project/types.ts`: `MainChannelMode`, `GeneratorSettings`, `DEFAULT_SETTINGS`, `PROJECT_VERSION`, `ProjectAudioMetadata`, `ProjectData`.
  - Implemented default block generation (`src/blocks/defaultBlocks.ts`): 30% `stop`, 30% `normal`, 40% `finish`, handling empty/non-positive/non-finite and ultra-short durations safely.
  - Implemented block editing operations (`src/blocks/editBlocks.ts`): `validateBlocks`, `splitBlock`, `resizeBlockBoundary`, `changeBlockType`, `mergeAdjacentBlocks`, `deleteBlock`, and `convertRangeToStop`, preserving contiguous `[0, durationSec]` invariants across all operations.
  - Implemented UFOSA-compatible CSV serialization (`src/csv/serializeCsv.ts`): UTF-8 BOM, CRLF line endings, headerless `time,direction,speed`, duplicate state row normalization, and final stop row (`speed: 0`).
  - Implemented CSV validation and parsing (`src/csv/validateCsv.ts`): `validateMotionEvents`, `parseCsvText`, `validateCsvText` checking BOM, CRLF, integer syntax, strictly increasing timestamps, duration bounds, direction `0 | 1`, speed `0` or `20..90`, minimum 1.0s direction hold, duplicate state rows, and final stop row.
  - Implemented motion statistics (`src/csv/stats.ts`): `calculateMotionStats` computing block ratios, active/rest time and ratios, weighted mean/median/max speed, direction flip count, median/min direction hold, longest continuous active run, internal rest count, and CSV row count.
  - Added unit tests (`src/blocks/blocks.test.ts`, `src/csv/csv.test.ts`) covering all domain operations and edge cases.
  - Did not implement real audio decoding, waveform GUI, block editing GUI, or the full motion generation algorithm.
- Files changed:
  - Added `src/blocks/types.ts`, `src/blocks/defaultBlocks.ts`, `src/blocks/editBlocks.ts`, `src/blocks/blocks.test.ts`
  - Added `src/motion/types.ts`
  - Added `src/project/types.ts`
  - Added `src/csv/serializeCsv.ts`, `src/csv/validateCsv.ts`, `src/csv/stats.ts`, `src/csv/csv.test.ts`
  - Removed obsolete `.gitkeep` files in `src/blocks/`, `src/motion/`, `src/csv/`, `src/project/`
  - Updated `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm test`: passed — 3 test files, 24 tests (`src/appInfo.test.ts`: 1, `src/blocks/blocks.test.ts`: 12, `src/csv/csv.test.ts`: 11)
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Exact Dankelheit CSV file-association rule is not confirmed.
  - Stimulation-load formula and threshold defaults need implementation and feedback tuning in Stage 4.
  - Audio loading/analysis, motion generation, editing GUI, and export/project persistence UI are not yet implemented.
- Decisions needing human confirmation:
  - None for Stage 2.
- Next recommended task:
  - Stage 3 in `docs/IMPLEMENTATION_PLAN.md` (`feat: add local audio analysis`).

### 2026-12-23 Dependency vulnerability fix (pre-Stage 2)

- Agent/tool: Antigravity (Gemini Helium)
- Completed:
  - Ran `npm audit --json` to inspect the 3 vulnerabilities reported after Stage 1 (1 moderate, 2 critical).
  - Identified all 3 in the `vitest@3.2.7` devDependency chain:
    - `vitest` (direct devDependency, critical, `0.0.95 - 4.1.10`): via `@vitest/mocker`, `tinypool`, and GHSA-82fw-gwwq-j7x9.
    - `@vitest/mocker` (transitive, moderate, `<=4.1.11`): GHSA-82fw-gwwq-j7x9 (path traversal / arbitrary file read), GHSA-qxg6-89mg-rqv8 (code injection via unauthenticated manual mock registration).
    - `tinypool` (transitive, critical, `<=2.1.1`): GHSA-5gmw-xhrv-c9v3 (prototype pollution gadget to RCE in worker options), GHSA-85c8-ppgw-ccpr (prototype pollution gadget to RCE in `run()` options).
  - Confirmed no fix existed in `vitest@3.x`; checked peer dependencies and confirmed `vitest@4.1.12` supports `vite@^6.0.0` (`6.4.6` installed) and Node `>=24.0.0`, drops `tinypool`, and updates `@vitest/mocker` to `4.1.12`.
  - Updated `vitest` from `^3.0.0` to `^4.1.12` via `npm install -D vitest@^4.1.12` (without `npm audit fix --force` and without jumping unnecessarily to `vitest@5.x`).
  - Did not implement Stage 2 or any later-stage feature.
- Files changed:
  - `package.json`
  - `package-lock.json`
  - `docs/STATE.md`
- Tests run:
  - `npm audit`
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
- Test results:
  - `npm audit`: passed — `found 0 vulnerabilities`
  - `npm test`: passed — 1 test file, 1 test (`vitest v4.1.12`)
  - `npm run build`: passed — `tsc --noEmit` clean, `vite build` succeeded (`dist/`)
- Known issues:
  - Exact Dankelheit CSV file-association rule is not confirmed.
  - Stimulation-load formula and threshold defaults need implementation and feedback tuning.
  - Only the Stage 1 placeholder screen exists; domain logic, audio analysis, motion generation, block editing, and CSV export are not yet implemented.
- Decisions needing human confirmation:
  - None.
- Next recommended task:
  - Stage 2 in `docs/IMPLEMENTATION_PLAN.md` (`feat: add core block and CSV logic`).

### 2026-12-23 Stage 1: Project scaffold

- Agent/tool: Antigravity (Gemini Helium)
- Completed:
  - Scaffolded React 19 + TypeScript + Vite local web app (`package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`).
  - Configured Vitest unit test setup (`src/appInfo.test.ts` smoke test).
  - Created basic app shell with a placeholder screen (`src/main.tsx`, `src/index.css`, `src/appInfo.ts`, `src/ui/App.tsx`).
  - Created folder structure for future modules: `src/audio/`, `src/blocks/`, `src/motion/`, `src/csv/`, `src/project/`, `src/ui/`.
  - Added `README.md` with local development, test, typecheck, and build commands.
  - Added `.gitignore` for `node_modules/`, `dist/`, local audio files, generated CSV files, private `*.ufocsv.json` files, logs, env overrides, and editor/OS files.
  - Installed dependencies with `npm install`.
  - Did not implement audio analysis, motion generation, block editing, or CSV export.
- Files changed:
  - `.gitignore`
  - `README.md`
  - `index.html`
  - `package.json`
  - `package-lock.json`
  - `tsconfig.json`
  - `vite.config.ts`
  - `src/appInfo.ts`
  - `src/appInfo.test.ts`
  - `src/index.css`
  - `src/main.tsx`
  - `src/ui/App.tsx`
  - `src/audio/.gitkeep`
  - `src/blocks/.gitkeep`
  - `src/motion/.gitkeep`
  - `src/csv/.gitkeep`
  - `src/project/.gitkeep`
  - `docs/STATE.md`
- Tests run:
  - `npm test` (`vitest run`)
  - `npm run build` (`tsc --noEmit && vite build`)
  - Dev server startup probe (`npm run dev -- --host 127.0.0.1 --port 4173 --strictPort` with HTTP GET check)
- Test results:
  - `npm test`: passed (1 file, 1 test)
  - `npm run build`: passed (`tsc --noEmit` clean, `vite build` succeeded)
  - Dev server probe: passed (HTTP 200)
- Known issues:
  - `npm install` reported 3 vulnerabilities (1 moderate, 2 critical) in installed packages; not investigated or auto-fixed in Stage 1 to avoid unrequested dependency churn. (Resolved in the 2026-12-23 dependency vulnerability fix.)
  - Exact Dankelheit CSV file-association rule is not confirmed.
  - Stimulation-load formula and threshold defaults need implementation and feedback tuning.
  - Only the Stage 1 placeholder screen exists; domain logic, audio analysis, motion generation, block editing, and CSV export are not yet implemented.
- Decisions needing human confirmation:
  - None for Stage 1.
- Next recommended task:
  - Stage 2 in `docs/IMPLEMENTATION_PLAN.md` (`feat: add core block and CSV logic`).

### 2026-12-23 Documentation setup

- Added root `AGENTS.md` with reading order and working rules for rotating agents.
- Added English repository documents:
  - `docs/SPEC.md`
  - `docs/DECISIONS.md`
  - `docs/PDCA.md`
  - `docs/STATE.md`
  - `docs/IMPLEMENTATION_PLAN.md`
- Removed parallel Japanese specification documents from the repository to avoid double maintenance. Japanese history is kept outside the repository by Sumire.

Tests run: none. Documentation-only change.

Known issues:

- Exact Dankelheit CSV file-association rule is not confirmed.
- Stimulation-load formula and threshold defaults need implementation and feedback tuning.
- MVP code does not exist yet.

## Next recommended task

Complete Stage 26 browser acceptance and the pending Stage 24–25 browser checks, then select the next task.

## Handoff template

Copy this section for each substantial task.

```markdown
### YYYY-MM-DD Task title

- Agent/tool:
- Completed:
- Files changed:
- Tests run:
- Test results:
- Known issues:
- Decisions needing human confirmation:
- Next recommended task:
```
