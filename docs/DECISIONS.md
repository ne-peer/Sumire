# Decisions and Rationale

This document records why the specification looks the way it does. Future agents must read it before changing product behavior.

## 2026-12-23: Local generator instead of direct generation

The user regularly uses UFOTW and wants CSV files generated from audio.

Options considered:

- Sumire generates each CSV directly.
- Build a local generator.

Decision: build a local generator.

Reasons:

- Uploading audio every time wastes tokens and effort.
- The user does not want audio taken outside the local environment.
- A local tool can regenerate CSV files repeatedly with the same rules.

Playback uses Dankelheit. Intiface Central is available but does not affect CSV generation.

## Sample analysis and time-unit correction

Two sample CSV files were analyzed.

Sample 1 is a long story/explanation/dialogue track and is the preferred movement reference. Its direction hold median is 4.0 seconds.

Sample 2 is a short finish-oriented track with different dialogue in the left and right channels. Its speed is high, but its direction hold median is 0.5 seconds.

The CSV time unit was initially misread as 10 ms. This was corrected to 100 ms because sample 2 ends at time `4140`, exactly matching its 414.0-second audio duration.

This correction matters: sample 1's median direction hold is 4.0 seconds, not 0.4 seconds, matching the user's preference for longer rotation in one direction.

## Track types and blocks

Sample 1 and sample 2 differ in nature: story/explanation versus finish. Asset-level presets were considered, but the user prefers adjusting blocks within one track.

Decision:

- Support block types: stop, tease, normal, finish.
- Allow GUI dragging of block boundaries.
- Allow splitting and changing blocks manually.
- Use default blocks of 30% tease, 30% normal, 40% finish.

Silence-only auto-segmentation was rejected. Audio works rarely have long silence, and explanation sections should stop while play sections move. Silence-only segmentation would create tiny blocks and make manual correction difficult.

## Speed gradient and limits

Decision:

- Normal speed gradient: 30–80.
- Absolute generated limits: 20–90.
- Adjust speed using later track position, loudness, speech continuity, and related excitement signals.

The attachment coefficient is not included in the generator. Dankelheit applies the coefficient during playback. Typical playback coefficients are 30–60% for a high-stimulation attachment and 60–80% for a low-stimulation attachment.

The 20–90 generated limits exist so coefficient adjustment does not make playback absurdly slow or fast.

## Stimulation model

User-provided premises:

- Longer rotation in one direction produces stronger stimulation.
- Stimulation strength depends on speed plus rotation duration.
- Frequent direction reversal does not meaningfully increase stimulation.
- Excessive reversal becomes repeated micro-stops and can make stimulation almost disappear.
- Minimum direction hold should be about 1 second.
- Teasing can work at low speed without stopping.
- Finish movement still needs moderate rests because continuous movement can numb sensation and reduce sensitivity.

Decision:

- Minimum direction hold: 1.0 second.
- Do not copy sample 2's 0.5-second reversals as normal behavior.
- Use one consistent stimulation-load/rest rule across block types.
- Higher speed accumulates load faster and rests sooner.

Rejected alternative: make tease blocks rest more and finish blocks rest less as a simple block-based rule. This conflicts with the user's feedback that slow teasing does not need stops and finish still needs rests.

## Context assist

Transcription plus LLM analysis was considered for automatic block assignment.

Explicit cues such as “start” or onomatopoeia may be easy to detect, but complex works may not contain clear cues. Estimated performance was roughly 70–80% overall block-label agreement, with many tracks still needing manual boundary correction.

Decision:

- Context assist is a future feature.
- Design the block model so suggestions can be added later.
- Context assist must propose blocks with confidence and reason.
- It must not silently finalize uncertain blocks.
- MVP uses waveform analysis and manual block editing.

## Generation philosophy

Core philosophy:

> Prefer moving over stopping awkwardly.

Japanese original: 「変に止まるくらいなら動いている方がいい」

The passing level is to keep moving while speech is present. Then the user manually stops silence or sections that clearly should not move.

The main product challenge is how high the initial automatic generation score can start and how feedback improves it.

## Threshold settings

Decision:

- Include threshold inputs from the MVP.
- Use text/number inputs, not sliders, because values are not changed frequently.
- Tune values from feedback on actually generated CSV files.

## Stage 6 export and project files

Decision:

- Export CSV and project JSON as browser downloads; never upload project or audio data.
- Project JSON stores audio metadata, blocks, and settings, but it does not embed audio samples.
- When importing a project before loading audio, restore it only after the user loads audio with matching duration.
- When importing over already loaded audio, require duration agreement within 0.1 seconds.
- Persist settings in browser local storage as an optional convenience; project JSON remains the portable copy.
- Block final CSV export if block, settings, or motion validation fails.

## Stage 7 unified file intake

Decision:

- Classify intake files by extension and MIME type, with project JSON content validation before restore.
- Accept project JSON alone through drag/drop, including restoration against already-loaded matching audio.
- Accept one audio file and one project JSON dropped together, then restore only after duration validation.
- Keep dedicated audio/project file pickers as alternatives to drag/drop.
- Do not present project JSON as unsupported audio; show supported formats and project JSON in unsupported-file guidance.

## Stage 8 integrated playback and motion simulation

Decision:

- Keep playback and simulation in the editing screen. The loaded local file is exposed only through a browser object URL and revoked when replaced or unmounted.
- Use current-time lookup against generated motion frame traces for the signed speed and block/rest state.
- Direction `0` is positive (clockwise/right) and direction `1` is negative (counterclockwise/left) in the signed meter.
- A short waveform click seeks; a pointer drag beyond the click threshold selects a range.
- Range loop, split at playhead, and stop conversion use existing block operations and undo behavior.
- Throttle playhead React updates to avoid animation-frame-rate full rerenders.

## Stage 9 seeded motion variation

Decision:

- Store a non-negative 32-bit `motionSeed` in settings and project JSON.
- Use one deterministic PRNG for rest thresholds/durations, direction holds, and small ramp offsets.
- Keep stop/silence behavior, speed bounds, minimum direction hold, and CSV validation unchanged.
- Vary stimulation-load thresholds by ±20% per rest cycle and forced rests around the configured guide within 1.2–3.2 seconds.
- Vary direction holds by ±35% with occasional longer holds.
- Vary speed by a bounded ±2 offset at existing ramp ticks without adding 100 ms jitter.

## Stage 10 backward compatibility and block palette

Decision:

- Missing `motionSeed` in project JSON or persisted settings is normalized to default seed `1`.
- A present `motionSeed` remains subject to strict integer and 32-bit range validation.
- Block UI colors use only the muted warm scale: gray, pale peach, soft coral orange, and deeper rose-pink coral.
- Waveform display colors remain unchanged.

## Stage 11 GUI refinement and branding

Decision:

- Default blocks move to tease/normal/finish at 30/30/40.
- Reset-to-default-blocks is removed; loading/reloading audio restores defaults.
- Playback stays above the visualizer and editing actions stay below it.
- Undo remains in the editing row and is placed at the far right.
- Block labels use readable color/text without a text shadow.
- The header uses the supplied logo with a prominent violet `Sumire` title and softer subtitle.

## Stage 12 reference CSV, privacy, and footer

Decision:

- Reference CSV remains read-only and separate from generated motion and editable blocks.
- Conversion is approximate and requires explicit confirmation; it pushes the previous block set onto Undo and retains the reference for comparison.
- Short stops are absorbed and only sustained stopped intervals become stop blocks.
- Simulated source can switch between generated motion and reference CSV.
- Local-only processing is stated directly in the header privacy note.

## Platform and implementation division

Options considered: Electron, local web app, Muse Space.

Decision:

- Platform: local web app.
- Implementation: external AI coding agents, mainly within free tiers.
- Sumire maintains specification, history, evaluation, and PDCA.

Reasons:

- Local web app keeps audio local.
- Waveform and drag editing are practical in a browser.
- The frontend can later be wrapped with Tauri or Electron.
- Muse Space is less suitable for local files, project persistence, folder processing, and future local ASR integration.
- Electron is heavier than needed for the MVP.

## Multi-agent development

The user may switch frequently between AI coding tools to stay within free tiers.

Decision:

- Repository documents are the shared memory between agents.
- `AGENTS.md` tells each agent which documents to read.
- `docs/STATE.md` records current state and handoff notes.
- Repository technical documents are maintained in English only.
- Japanese history and nuance are maintained outside the repository by Sumire to avoid double maintenance.
- Agents must not edit the same files simultaneously.
- Each substantial task must update state and relevant decision/PDCA documents.

## Rejected alternatives

### Direct CSV generation by Sumire for every track

Rejected because of upload effort, token use, and privacy.

### Silence-only segmentation

Rejected because it creates tiny blocks and does not understand explanation versus play sections.

### Attachment coefficient in the generator

Rejected because it would require regenerating CSV files per attachment and complicate the rule set. Adjust during playback instead.

### Fine direction reversal for finish

Rejected because repeated micro-stops weaken stimulation.

### Muse Space as the main platform

Rejected because local files, persistence, batch processing, and future local ASR are better served by a local web app.

### Electron from the start

Rejected for MVP weight. Reconsider Tauri/Electron only when native capabilities become necessary.

## 2026-12-23: Post-MVP playback, simulation, and variation

Real-track generation and export succeeded. The owner requested:

- automatic drag-and-drop routing for audio and project JSON, including dropping both together
- audio playback, seeking, playhead, and signed speed-meter simulation integrated into the editing screen rather than a separate simulator
- waveform click to seek, drag to select a range, and a dedicated seek bar
- play/pause, ±5 second seek, playback-rate selection, selected-range loop, split at playhead, and easy stop conversion
- clear messaging when a file can be analyzed but cannot be played by the browser
- seeded bounded variation for rest timing/duration, direction holds, and micro-speed behavior so timing is not predictable, while preserving reproducibility through the project seed
- direction `0` treated as clockwise/right rotation until real-device checking disproves it

## 2026-12-23: Stage 11 GUI refinement and branding

- Playback and simulation were judged very good in real use; generated-motion quality still needs real-device feedback.
- Default blocks change to tease/normal/finish at 30/30/40 because the owner prefers starting from movement and manually stopping explanation sections.
- Reset-to-default-blocks is removed because reloading the audio is sufficient.
- Editing actions move below the visualizer, with Undo at the far right; playback controls stay above the visualizer.
- Block labels lose text shadow for readability.
- The block list becomes drag-resizable while preserving its current default height.
- The block-type control gets a visible theme-color swatch beside its label.
- Branding becomes violet `Sumire` with a softer subtitle, a purple/white single-fan-blade rotation logo in the header, and the same mark as favicon.

## 2026-12-23: Stage 12 reference CSV, privacy note, and footer

- Existing CSVs are first shown read-only as a reference layer; they do not silently become editable blocks.
- `Sumireで編集する` is the explicit one-step conversion action, with confirmation and Undo protection.
- Conversion is approximate block reconstruction, not exact recovery of original fine speed/direction behavior.
- The reference remains visible after conversion for comparison.
- Local-only processing is stated directly under the header description because users care about audio privacy.
- Footer follows WhiteRoom's author/version/repository pattern, arranged horizontally for Sumire's wider layout.
- Logo/favicon are circular; `#dbc6f1` was too low-contrast against white, so the logo background is `#b789e8`.

## 2026-12-24: Adjustable stimulation block definitions

- Real-device testing led to replacing semantic block labels with adjustable stimulation definitions. Editing a definition applies to every placement using it; definitions are capped at 200 while placements are unlimited.
- Speed is fixed per definition and no longer varies with loudness, excitement, or track progress. Application-wide speed range is 1–100; stop remains fixed at 0. The former 30–80 gradient and 20–90 limits are removed.
- Patterns are long rotation, fine reversal, stop + rotation, one-direction acceleration/deceleration, and one-direction constant speed. Acceleration uses absolute low/high speeds, stepped switching by default, optional smooth switching, and reverses after a configured number of low-to-high cycles.
- Rest is specified by stop duration and total stop count across a placement, with seeded jitter up to ±20%. Short placements pack rests and may reduce effective count; this rule needs tuning after observing motion.
- Silence stops motion by default per definition. `無音区間も動作` can continue through silence. Silence pauses pattern/rest progress rather than consuming it.
- Former finish becomes climax. New finish defaults to speed 90, fixed 3-second reversal, and no rests. Initial layout is stop/tease/normal/climax at 20% each, then finish 10% and stop 10%, explicitly as a sample for user adjustment.
- Block-settings files contain definitions only and replace current definitions after confirmation. Project JSON embeds used definitions. Old project backward compatibility is intentionally not required.
- Reference CSV conversion remains low-cost and approximate, mapping to existing built-in presets by average speed and creating no user definitions.
- Old stimulation-load, direction-maintenance, speed-ramp, and excitement-speed parameters/functions may be physically deleted; Git history is the recovery path. Silence threshold and analysis source remain.
- Design redesign is postponed until this block model is implemented and evaluated.
- Random placement was added to Stage 18 for quickly producing a complete CSV layout: equal-probability multi-selected definitions, configurable placement length defaulting to 15 seconds, whole-waveform replacement after confirmation, final remainder retained, no consecutive duplicate by default with an allow-duplicates option, disabled below two selections, and redraw on repeated execution.

## Open questions

- Exact Dankelheit CSV file-association rule
- Priority of non-WAV formats
- Exact silence threshold defaults
- Rest packing/count-reduction behavior in short placements
- Initial stimulation preset feel after real-device use
- Asset-level presets
- Batch processing
- Context-assist timing

## 2026-12-25: Frequency-based definition controls

Rest count and fixed reversal interval were replaced by intuitive frequency controls. Rest frequency 0–100 maps logarithmically from no rests / about 120-second nominal interval to about 3 seconds, with duty and active-gap safety caps. Reversal frequency 0–10 maps from no reversal / about 10 seconds to about 0.75 seconds and applies to reversal, stop-plus-rotation, acceleration, and constant patterns. Long and fine reversal consolidate into one reversal pattern. Rest-position and reversal-interval jitter are separate per-definition toggles, both default on. Definition ordering uses drag and drop without up/down buttons; built-ins can be fully reset after confirmation. Legacy browser/settings/project definitions migrate to the new fields.

## 2026-12-26: Save exports beside the audio file

CSV and project export should start in the loaded audio file's directory. The owner chose the save-dialog approach over granting a separate output-folder permission: retain the audio file handle from drag-and-drop or `showOpenFilePicker()`, then call `showSaveFilePicker()` with that handle as `startIn`. A dialog therefore appears on each export, but no separate folder selection is needed when the audio location changes. Timestamp filenames default on (`_yyyymmdd-hhmmss`, local time) to avoid same-name collisions; turning the setting off restores legacy names and relies on browser/OS overwrite confirmation. Unsupported browsers or missing handles fall back to ordinary download. Handles remain session-only and are never serialized.

## 2026-12-26: Collapsible definition editor

The definition editor made the app look more complex than the common workflow requires. It moves above the playback section as an accordion, collapsed on first use with the open/closed state remembered in the browser. While collapsed, a random-placement button sits to the right of the heading and uses the current pool/settings; while expanded, that heading button hides and the existing button below the random settings remains. Random-placement default length changes to 10–20 seconds. Whole-placement confirmation is skipped only while placements are exactly the untouched initial layout; after that, confirmation returns and Undo remains available. A quick-mode draft mentioned during discussion was explicitly withdrawn and is not part of this decision.

## 2026-12-26: Silence-stop shortcut

A subtle `無音区間はなるべく停止する` checkbox sits immediately right of random placement, both in the collapsed accordion heading and in the expanded right-aligned inner action row. It is only a shortcut for the existing silence threshold: checked exactly at `-35 dB`, checking writes `-35`, and unchecking returns to automatic (`null`). No separate boolean is persisted, and per-definition silence behavior is unchanged.
