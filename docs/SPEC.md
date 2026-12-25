# UFOTW CSV Local Generator Specification

- Version: 0.1
- Date: 2026-12-23
- Status: MVP specification
- Canonical language: English

## 1. Purpose

Build a local web app that generates a UFOSA-compatible CSV file for UFOTW from a local audio file.

Both sides use the same movement. Playback is performed with Dankelheit. Intiface Central is installed on the user's PC, but it is not part of the MVP.

Audio must not leave the user's PC. Loading, decoding, analysis, editing, and CSV generation must all happen locally in the browser.

## 2. Product philosophy

The central design principle is:

> Prefer moving over stopping awkwardly.

Japanese original: 「変に止まるくらいなら動いている方がいい」

For works without a dedicated CSV, the user previously played a predefined template CSV while listening to another audio track. Therefore, even without context understanding, the generator reaches a passing level if it keeps moving while speech is present and follows the waveform reasonably well.

The user can then manually convert silence, explanation sections, or other unsuitable ranges into stop blocks.

When the algorithm is uncertain, prefer low-speed movement over stopping.

## 3. Platform

Use a local web app.

Recommended stack:

- React
- TypeScript
- Vite
- Canvas or SVG for waveform and block editing
- Web Audio API for decoding
- Web Worker for heavy analysis if needed

Do not use a hosted Muse Space as the main platform. Do not start with Electron. If native file handling or folder batch processing becomes necessary later, wrap the same frontend with Tauri or Electron.

Future transcription and local-LLM context assist must be possible without redesigning the block model or motion renderer.

## 4. MVP scope

### Included

- Load one local audio file by drag and drop or file picker.
- Classify dropped or selected files as audio, project JSON, or unsupported.
- Load project JSON alone by drag/drop or restore it when matching audio and project are dropped together.
- WAV support is mandatory. Support MP3, FLAC, M4A, and other formats when the browser can decode them.
- Display waveform.
- Analyze audio:
  - main channel
  - voice activity
  - loudness
  - speech continuity
  - excitement score
- Generate default blocks:
  - first 30%: stop
  - middle 30%: normal
  - remaining 40%: finish
- Edit blocks:
  - drag boundaries
  - split blocks
  - merge or delete blocks
  - change block type
  - select a range and convert it to a stop block
  - undo/redo if feasible
- Edit thresholds through text/number inputs.
- Display generated-motion statistics.
- Export CSV.
- Export and import project JSON.
- Persist settings locally.
- Integrated audio playback, seeking, synchronized playhead, signed motion meter, and selected-range loop in the editing screen.
- Persist a deterministic motion seed and provide bounded seeded rest, direction, and ramp variation.
- Use a muted warm block palette across the block lane and block list: gray stop, pale peach tease, soft coral normal, rose-pink coral finish.
- Load UFOSA-compatible CSV as a read-only reference layer and optionally convert it approximately to editable blocks.

### Excluded from MVP

- Transcription
- LLM context assist
- Attachment coefficient correction
- Intiface Central integration
- Direct Dankelheit control
- Folder batch processing
- Cloud sync
- Accounts
- Analytics or telemetry

## 5. CSV format

The CSV has no header and three integer columns:

```csv
time,direction,speed
```

Example rows:

```csv
2567,0,20
2617,1,20
2627,0,20
2687,0,0
```

Rules:

- Time unit: 100 ms. For example, `4140` means 414.0 seconds.
- Direction: `0` or `1`. Current working assumption: `0` is clockwise/right rotation and `1` is counterclockwise/left rotation. This must be easy to correct if real-device checking disproves it.
- Speed: `0`, or an integer from 20 to 90.
- Normal speed gradient: 30 to 80.
- Encoding: UTF-8 with BOM.
- Line endings: CRLF.
- Time must be strictly increasing.
- Emit a row when state changes.
- Final row must have speed `0`.
- Do not emit unnecessary duplicate state rows.

Default output name:

```text
<audio basename>_UFO.csv
```

The suffix must be configurable because the exact Dankelheit file-association rule is not yet confirmed.

Default project name:

```text
<audio basename>.ufocsv.json
```

## 6. Reference samples

### Sample 1: long story track

- Audio: WAV, stereo, 39:27, no sound effects, dialogue only.
- Nature: long track with story, explanation, and dialogue.
- CSV range: 4:16.7 to 38:17.3.
- Rows: 1,016.
- Active ratio: about 72.7%.
- Mean active speed: about 32.2.
- Median active speed: 30.
- Maximum speed: 65, mainly near the end.
- Direction flips: 312.
- Direction hold: median 4.0 seconds, mean about 6.5 seconds.
- Active run: median 24 seconds.
- Speed often ramps gradually in 0.4-second steps around 25–35.

This sample is the preferred movement reference. In particular, relatively long rotation in one direction feels good. Excessively frequent reversal can feel poor.

### Sample 2: short finish track

- Audio: WAV, stereo, 6:54, no sound effects.
- Nature: short finish-oriented track.
- Left and right channels contain different dialogue.
- CSV starts at 2:24.6.
- Active movement ends at 5:50.5.
- Final CSV time is 414.0 seconds, exactly matching the audio duration.
- Rows: 369.
- Speed range: 53–85 plus 0.
- Median active speed: 85.
- Direction flips: 329.
- Direction hold: median 0.5 seconds.
- Active run: median 0.9 seconds.

This sample may be used as a reference for intensity, but its 0.5-second reversals must not be copied as normal behavior because they conflict with the stimulation model below.

### Different left/right dialogue

When left and right channels contain different speech, analysis may lean toward either side.

For the MVP, choose one main channel per track based on voice activity and energy, then keep it fixed. Do not switch the main channel whenever dialogue changes sides. The other channel may be used as a secondary cue for simultaneous speech or excitement.

## 7. Stimulation model

These requirements are based on the user's physical feedback and must not be treated as optional tuning details.

### Speed and rotation duration

Stimulation strength depends on both speed and how long rotation continues in one direction. Longer rotation in one direction produces stronger stimulation.

### Direction reversal

Frequent direction reversal does not meaningfully increase stimulation.

If reversal is too frequent, the result becomes repeated micro-stops and stimulation can almost disappear. This is especially poor for finish-oriented movement.

Therefore:

- Minimum direction hold: 1.0 second.
- Typical tease/normal direction hold: 3–6 seconds.
- Typical finish direction hold: 2–5 seconds.
- Prefer reversal at speech or silence boundaries after the target hold has elapsed.
- Do not use direction reversal as the main expression of excitement. Use speed, rotation duration, and duty cycle.

### Rests and sensitivity

Teasing can be effective at low speed without stopping.

During finish, continuous movement for too long can numb nipple sensation and reduce sensitivity. Moderate rests are therefore necessary even in finish blocks.

Use one consistent stimulation-load model across block types:

- Low speed accumulates load slowly and can continue longer.
- High speed accumulates load quickly and triggers rests sooner.
- Natural silence and rests recover load.

### Playback coefficient

Dankelheit can apply a speed coefficient during playback.

Typical user settings:

- High-stimulation attachment: 30–60%.
- Low-stimulation attachment: 60–80%.

Do not include the attachment coefficient in the generator. Generate CSV files by one consistent rule and adjust the coefficient during playback.

To keep playback usable after coefficient adjustment, generated speed is limited to 20–90. The normal gradient is 30–80.

## 8. Blocks

Block types:

| Type | Japanese | Purpose | Speed guide |
|---|---|---|---:|
| `stop` | 停止 | Intro, explanation, outro, unsuitable ranges | 0 |
| `tease` | 焦らし | Slow movement | 30–45 |
| `normal` | 通常 | Standard movement | 40–60 |
| `finish` | フィニッシュ | Strong movement, later sections | 60–80 |

Speeds 20–29 are reserved for intro or weak teasing. Speeds 81–90 are reserved for clear peaks.

### Default blocks

On first load, always create:

- first 30%: `tease`
- middle 30%: `normal`
- remaining 40%: `finish`

This is a starting point for manual editing, not a claim that the boundaries are correct.

Do not auto-segment using silence alone. Audio works rarely contain long silence, and explanation sections should stop while play sections should move. Silence-only segmentation would create many tiny blocks and make manual correction difficult.

### Editing requirements

The GUI must support:

- dragging block boundaries
- splitting a block
- merging adjacent blocks or deleting a block
- changing block type
- selecting a waveform range and converting it to a stop block
- viewing block start/end times as text
- optional snapping to nearby silence or speech boundaries

Converting a range to a stop block must be especially easy because stopping explanation sections is expected to be the main manual correction.

### Project data

Project JSON must preserve at least:

```json
{
  "version": 1,
  "audio": {
    "fileName": "example.wav",
    "durationSec": 2367.0
  },
  "blocks": [
    {
      "id": "block-1",
      "type": "stop",
      "startSec": 0,
      "endSec": 710.1,
      "source": "default",
      "confidence": null,
      "note": ""
    }
  ],
  "settings": {}
}
```

Block `source` must distinguish values such as `default`, `manual`, and future `context-assist`.

## 9. Audio analysis

### Frame size

Use 100 ms analysis frames to align with CSV time.

For each frame, calculate at least:

- left RMS
- right RMS
- main-channel RMS
- peak
- dB value
- voice activity
- relative loudness
- speech continuity

Optional features include zero-crossing rate, spectral centroid, and onset strength. Do not overcomplicate the MVP.

### Main channel

Estimate voice-like duration and energy for each channel. Select the stronger channel as the main channel and keep it fixed for the track.

Provide a setting: `auto`, `left`, or `right`.

### Voice activity

Do not rely only on a fixed absolute volume threshold. Estimate the noise floor and loudness distribution within the track.

Use hysteresis and hangover so short gaps do not cause rapid on/off switching.

When uncertain, classify the frame as voice-active.

### Excitement score

Produce an excitement score around 0–1 and smooth it over several seconds to tens of seconds. Do not make speed jump with instantaneous loudness.

Possible inputs:

- relative loudness within the track
- speech continuity
- shortness of pauses
- onset or speech-density proxy
- simultaneous speech in both channels
- later position in the track

Track position is only a supporting signal. It must not override block type. For example, an explanation section near the end must not automatically become intense.

## 10. Motion generation

Separate generation into layers:

1. Block layer: stop, tease, normal, finish.
2. Intensity layer: block base speed plus excitement score.
3. Rest layer: natural silence and stimulation load.
4. Micro-motion layer: speed ramps and direction reversals.
5. CSV layer: state-change rows and validation.

### Target speed

Initial block ranges:

- tease: 30–45
- normal: 40–60
- finish: 60–80

Modulate within the block range using the excitement score.

Clamp final speed to 20–90. Keep normal output within 30–80.

Conditions for using 20–29 or 81–90 must be explicit in code or settings, and those ranges must not be used frequently.

### Speed ramp

Sample 1 often changes speed gradually in 0.4-second steps.

Initial values:

- ramp interval: 0.4 seconds
- ramp amplitude: target speed ±5
- step size: about 2

Immediate speed changes are allowed at block boundaries and rest start/end when necessary.

### Direction scheduling

Initial values:

- minimum hold: 1.0 second
- normal target hold: 3–6 seconds
- finish target hold: 2–5 seconds
- lower speed should generally hold direction longer

Prefer speech or silence boundaries after the target hold. If no boundary appears, reverse at the scheduled time.

### Seeded variation

Fixed rest timing and fixed direction holds feel mechanical and predictable. Motion generation must include bounded variation:

- Use a deterministic seeded pseudorandom generator. The same audio analysis, blocks, settings, and seed must reproduce the same motion.
- Store the seed in project JSON and persisted settings. Provide a reroll action that chooses a new seed without changing blocks.
- Vary the stimulation-load threshold per rest cycle, initially within about ±20%.
- Vary forced-rest duration around the configured guide, initially about 1.2–3.2 seconds when the guide is 2.0 seconds. Do not emit every forced rest at exactly the guide duration.
- Vary each target direction hold, initially within about ±35%, with occasional longer holds. Preserve the hard 1.0-second minimum.
- Add small bounded variation to speed/ramp timing without breaking speed limits or creating frame-by-frame jitter.
- Prefer distributions concentrated near the guide value over uniform extremes.
- Variation must not override stop blocks, natural-silence stops, speed limits, or direction-hold validation.

### Rest scheduling

Rests come from two sources:

1. Natural silence.
2. Stimulation-load limit.

Conceptual model:

```text
load += f(speed) * dt
load -= recoveryRate * dt   // during rest or low speed
if load >= loadThreshold:
    insert rest
```

Initial continuous-run guides:

- speed around 30: 60–90 seconds
- speed around 50: 30–45 seconds
- speed around 80: 10–20 seconds
- forced rest: 1–3 seconds
- short gaps: bridge at low speed
- silence of about 1 second or more: stop candidate

These are starting values for feedback tuning, not confirmed constants.

Prefer rests at speech boundaries. If load exceeds the limit substantially, stop without waiting for a boundary.

### Stop blocks

Speed must be 0 throughout a stop block. Avoid tiny accidental movement at stop-block boundaries.

## 11. Settings

Threshold input must be included from the MVP. Because these values are not changed frequently, text/number inputs are preferred over sliders.

Minimum settings:

| Setting | Initial guide | Notes |
|---|---:|---|
| Main channel | `auto` | `auto`, `left`, or `right` |
| Silence threshold | automatic | dB or relative value, manually overridable |
| Silence stop duration | 1.0 s | Silence at or above this is a stop candidate |
| Gap bridging / hangover | 1.0 s | Prevents rapid on/off switching |
| Minimum direction hold | 1.0 s | Hard lower bound |
| Target direction hold | 4.0 s | Typical guide |
| Ramp interval | 0.4 s | Speed update interval |
| Ramp amplitude | 5 | Around target speed |
| Stimulation load threshold | implementation-defined | Controls rest frequency |
| Forced rest duration | 2.0 s | Rest after load limit |
| Absolute speed minimum | 20 | Generated lower bound |
| Absolute speed maximum | 90 | Generated upper bound |
| Normal speed minimum | 30 | Normal gradient lower bound |
| Normal speed maximum | 80 | Normal gradient upper bound |
| Output suffix | `_UFO` | CSV file name suffix |

Show units and short explanations. Validate invalid values and either block generation with a clear error or clamp to a safe range.

Save settings in project JSON.

## 12. GUI

Minimum UI elements:

- audio file loading area
- waveform
- block lane aligned with the waveform
- generated speed curve if feasible
- block type controls
- settings panel
- statistics panel
- CSV export button
- project save/load controls

Block colors:

- stop: gray
- tease: blue family
- normal: green family
- finish: red family

Do not rely on color alone. Show labels.

Statistics before export:

- audio duration
- duration and ratio of each block type
- active ratio
- rest ratio
- mean, median, and maximum speed
- direction flip count
- median and minimum direction hold
- longest continuous active run
- rest count
- CSV row count

### Integrated playback and motion simulation

Playback and simulation are part of the editing screen, not a separate screen. The editor must provide:

- play/pause, seek bar, current time and duration
- seek backward/forward by 5 seconds
- playback-rate selection
- loop playback of the selected range
- a playhead synchronized across waveform, block lane, and speed curve
- one center-origin signed speed meter for UFOSA output: clockwise/right is positive, counterclockwise/left is negative, stopped is centered
- current direction, speed, block type, and rest/stop state
- split the block at the current playback position
- convert the selected range or a range starting at the current position to a stop block using existing editing operations

Interaction rules:

- A short waveform click seeks to that position.
- Dragging beyond a small movement threshold selects a range.
- The seek bar always controls playback position and never selects an editing range.
- Editing blocks or settings while playing updates the simulated motion from the latest generated result. The UI must make stale/regenerating state clear if regeneration is debounced.
- The meter derives its state from audio current time and the generated motion. Do not smooth or interpolate so much that it visibly lags the CSV state; only minor visual smoothing is allowed.
- Playback should pass the local File/Blob to the browser media element through an object URL. Do not retain fully decoded PCM solely for playback.
- If analysis succeeds but the browser cannot play the format, keep editing/export available and show a clear message that in-app playback is unavailable for that file.
- Revoke object URLs when replacing audio or unmounting.

Imported CSV simulation is desirable for debugging existing files. If implemented, generated motion and imported CSV must be clearly labeled as different simulation sources and must not overwrite editing blocks or settings.

## 13. Architecture

Keep responsibilities separate. Suggested structure:

```text
src/
  audio/
    decode.ts
    analyze.ts
    voiceActivity.ts
    excitement.ts
  blocks/
    types.ts
    defaultBlocks.ts
    editBlocks.ts
  motion/
    intensity.ts
    restScheduler.ts
    directionScheduler.ts
    ramp.ts
    renderMotion.ts
  csv/
    serializeCsv.ts
    validateCsv.ts
    stats.ts
  project/
    types.ts
    serializeProject.ts
  ui/
    App.tsx
    Waveform.tsx
    BlockLane.tsx
    SettingsPanel.tsx
    StatsPanel.tsx
```

The exact file layout may change, but audio analysis, block management, motion generation, and CSV output must remain separate.

Future context assist should use an interface like:

```ts
type BlockSuggestion = {
  startSec: number;
  endSec: number;
  type: "stop" | "tease" | "normal" | "finish";
  confidence: number;
  reason: string;
  source: "context-assist";
};
```

Context assist proposes blocks. It does not silently finalize uncertain decisions.

## 14. Validation

Before CSV export, verify:

- time is strictly increasing
- time values are integers in 100 ms units
- direction is 0 or 1
- speed is 0 or an integer from 20 to 90
- final row has speed 0
- no timestamp exceeds audio duration
- direction hold does not fall below 1.0 second except for explicitly documented boundary cases
- duplicate state rows are not emitted unnecessarily

If validation fails, do not export. Show the reason.

## 15. Tests

At minimum, test:

- CSV serialization: BOM, CRLF, no header, final stop row
- CSV validation: reversed time, invalid direction, out-of-range speed
- default blocks: 30% / 30% / 40%
- block editing invariants
- minimum direction hold
- speed clamping
- rest scheduling: higher speed rests sooner
- main-channel selection
- file intake classification for audio, project JSON, and unsupported files
- seeded motion reproducibility and different-seed variation
- forced rests are not all exactly the configured guide duration
- direction holds vary while respecting the 1.0-second minimum
- motion state lookup at a playback time, including before the first row and after the final stop

Do not commit real audio works. Use synthetic audio or generated fixtures.

## 16. Open questions

- Exact Dankelheit CSV file-association rule
- Priority of non-WAV audio formats
- Exact stimulation-load formula and initial values
- Exact silence threshold defaults
- Fine-tuning of block speed ranges
- Asset-level presets
- Multi-track batch processing
- Timing of context assist

Do not block the MVP on these questions. Use safe defaults and make values configurable.

## 17. Acceptance criteria

The MVP is acceptable when:

1. It runs locally.
2. It loads a local audio file.
3. Default blocks are shown as 30% / 30% / 40%.
4. Block boundaries can be dragged.
5. A selected range can be converted to a stop block.
6. Thresholds can be edited through text/number inputs.
7. CSV can be exported.
8. CSV format matches this specification.
9. Statistics are displayed.
10. Project JSON can be saved and restored.
11. Audio is not sent externally.

## 18. Glossary

| Japanese | English used here | Meaning |
|---|---|---|
| 焦らし | tease | Slow, restrained movement intended to build anticipation |
| 通常 | normal | Standard movement |
| フィニッシュ | finish | Strong movement for climax/finish sections |
| 停止 | stop | No movement |
| 変に止まるくらいなら動いている方がいい | Prefer moving over stopping awkwardly | Core generation philosophy |


## 19. Post-MVP feedback requirements (2026-12-23)

Real-track operation succeeded. The next requirements are:

1. Drag-and-drop intake must classify audio and project JSON automatically. Dropping audio and project JSON together must load both and restore the project. Unsupported files must receive a friendly message naming the supported audio formats and project JSON.
2. Playback, seeking, playhead, and signed speed-meter simulation must be integrated into the editing screen as specified in section 12.
3. Rest timing, rest duration, direction holds, and micro-speed behavior must use seeded bounded variation as specified in section 10.
4. Direction `0` is treated as clockwise/right rotation until real-device checking proves otherwise.


## 20. GUI refinement requirements (2026-12-23)

After using the Stage 10 simulator, the owner confirmed playback and simulation feel very good. The next GUI requirements are:

1. Timeline block labels such as tease/normal/finish must not use text shadow.
2. Editor order is playback controls, waveform/block visualizer, then editing controls.
3. Split-at-playhead and stop-at-playhead belong in the editing row below the waveform. Undo is the rightmost action in that row.
4. Reset-to-default-blocks is removed; reloading audio restarts from defaults.
5. The block-list scroll area keeps its current default height but can be drag-resized taller.
6. Default blocks are 30% tease, 30% normal, and 40% finish.
7. The block-type dropdown/control shows the corresponding block theme color immediately left of its label. Because native option swatches are unreliable, a swatch beside the select is acceptable.
8. Header title is `Sumire ─ UFOTW CSV Local Generator`: violet, slightly larger `Sumire`; softer dark subtitle at about the previous size; logo at the left of the title and as favicon.


## 21. Reference CSV and trust display requirements (2026-12-23)

1. Existing CSV files created outside Sumire can be loaded as a read-only reference layer over the waveform and simulator. Loading a reference must not overwrite editable blocks or settings.
2. Simulation source can switch between generated result and reference CSV. Reference statistics and duration-mismatch warnings are shown.
3. A `Sumireで編集する` button explicitly converts the reference into approximate editable blocks after confirmation. Previous blocks are recoverable through Undo, and the reference remains available for comparison.
4. Conversion treats long stops as stop blocks, ignores short stimulation rests as boundaries, classifies active regions by smoothed speed level/trend, merges same-type neighbors, absorbs very short blocks, and covers the full audio duration.
5. The header shows, in smaller lower-contrast text: `音声ファイルの読み込み、解析、編集、CSV生成はすべてブラウザ内で行われ、音声やプロジェクトデータが外部へ送信されることはありません。`
6. A horizontal footer shows `Sumire v<version>`, `Developed by ne_peer`, `© 2026 ne_peer`, and a linked `github.com/ne-peer/Sumire`. Version comes from `package.json` as the single source of truth.
7. Header logo and favicon are circular with transparent corners; logo background color is `#b789e8`.


## 22. Waveform viewport and integrated block requirements (2026-12-24)

1. For audio longer than 10 minutes, show an overview map above the main waveform with full waveform, block colors, playhead, and viewport frame. Initial viewport is full track.
2. Overview click centers the viewport; dragging the frame moves it. Mouse wheel over overview or main waveform zooms; wheel elsewhere scrolls the page normally.
3. Main waveform, speed curves, blocks, selection, playhead, and boundary editing all use the viewport time range and remain accurate when zoomed.
4. During playback, viewport follows when playhead leaves it; manual viewport interaction temporarily pauses follow under a simple documented rule.
5. Separate block lane is removed. Blocks are rounded colored regions integrated into the waveform area, with label space above waveform and `#<number> <type>` at upper left. The playhead block label is larger.
6. Read-only reference CSV hides generated orange solid curve and shows reference as pink solid. After conversion, generated is orange solid and reference is pink dashed.


## 23. Stereo display and analysis source (2026-12-24)

1. Main waveform shows left and right channels in two stacked lanes regardless of analysis source. Overview may use a combined either-channel envelope.
2. Automatic generation analysis source is selectable: combined left+right (default), left only, or right only.
3. Combined voice activity is the union of channels; combined loudness/excitement must not cancel one-sided speech. Left-only/right-only restrict analysis to that channel.
4. Changing source recomputes analysis and motion without resetting blocks/viewport/playhead/reference. Selection persists in settings/project; legacy auto migrates to combined and legacy left/right are preserved.


## 24. Adjustable stimulation block definitions (2026-12-24)

This section supersedes conflicting block, speed-range, default-layout, and motion-generation requirements in earlier sections. It was decided after real-device testing. Design redesign remains postponed until this model is implemented and evaluated.

### 24.1 Block definitions and placements

1. A block is an adjustable stimulation definition, not merely a semantic label. Timeline placements reference a definition by stable ID. Editing a definition immediately applies to every placement using it.
2. At most 200 block definitions may exist. Timeline placements are unlimited.
3. Built-in definitions are stop, tease (`焦らし`), normal (`通常`), climax (`クライマックス`), and finish (`フィニッシュ`). The former finish preset is renamed climax; finish is a new stronger preset.
4. Built-in definitions cannot be deleted, but their name, color, and adjustable values can be edited, subject to the stop-speed rule below. User definitions can be added, renamed, recolored, duplicated, reordered, and deleted.
5. Deleting an in-use user definition requires a warning. If the user confirms force deletion, every placement using it is replaced with the built-in stop definition while preserving placement boundaries. Undo must be able to restore the prior placements and definition state where practical.
6. Duplicate names are not assumed to identify definitions; stable IDs do. The UI should still make definitions distinguishable by name and color.

### 24.2 Definition fields and patterns

Each non-stop definition has a pattern, rest settings, and a per-definition `無音区間も動作` option. Speed is a fixed configured value and does not vary with loudness, excitement, track progress, or other audio features.

Patterns are:

1. **Long rotation**: rotate in one direction for a seeded duration in the 3–5 second range, then reverse. Initial direction is right/clockwise (`0`).
2. **Fine reversal**: rotate for a seeded duration in the 0.75–1.25 second range, then reverse. Initial direction is right/clockwise.
3. **Stop + rotation**: stop for 0.5 seconds, rotate for a seeded 0.75–1.25 seconds, and reverse direction on every rotation cycle. Initial rotation direction is right/clockwise.
4. **One-direction acceleration/deceleration**: alternate between configured low and high absolute speed values. Defaults are low 40, high 80, interval 1 second. One low-to-high transition counts as one cycle; after the configured cycle count (default 4), reverse direction. Direction is selectable. Stepped switching is the default; a smooth-transition ON/OFF option selects smooth interpolation instead. This pattern has low/high speed fields instead of the ordinary single-speed field.
5. **One-direction constant speed**: rotate continuously at the configured fixed speed in a selectable direction.

The stop definition always has speed 0. Its speed cannot be changed; pattern/rest controls are disabled or omitted for it. Other speed values, including acceleration low/high values, are integers in the application-wide range 1–100. The former normal 30–80 gradient and absolute 20–90 generated-speed limits are removed.

### 24.3 Rest stops

1. Rest behavior is configured by stop duration in seconds and stop count for the whole placement duration. A count of 0 disables scheduled rests.
2. For count `n`, nominal rest positions divide the placement internally, avoiding the immediate start and end. Each position is jittered by at most ±20% using the seeded random source.
3. If placement duration cannot fit the requested rests while leaving usable active intervals, rests are packed into the available range and the effective count is reduced as needed. This behavior is an initial rule to tune after observing generated motion.
4. Pattern phase and rest scheduling reset at every placement boundary.
5. Seeded variation remains reproducible. The same audio analysis, placements, definitions, settings, and seed produce the same motion; rerolling the seed changes jittered timings.

### 24.4 Silence behavior

1. By default, a non-stop block stops during detected silence. If its `無音区間も動作` option is ON, it continues during silence.
2. When silence stops motion, pattern phase and scheduled-rest progress do not advance. When voice activity returns, motion resumes from the paused pattern/rest state rather than jumping ahead by silence duration.
3. Silence threshold and analysis source settings remain. Analysis source remains combined (default), left only, or right only, and waveform display remains two-lane for stereo.
4. Remove old motion-generation parameters and behavior for stimulation load, direction-maintenance targets, speed ramps, excitement-based speed modulation, and related stop/movement controls. Unused old functions may be physically deleted; Git history is the recovery path. Do not keep dead code solely for possible restoration.

### 24.5 Built-in defaults and initial layout

Built-in initial values are:

| Definition | Speed | Pattern | Rest |
|---|---:|---|---|
| Stop | 0 fixed | none | none |
| Tease (`焦らし`) | 35 | Long rotation | 2.0 s × 2 |
| Normal (`通常`) | 50 | Long rotation | 1.0 s × 2 |
| Climax (`クライマックス`) | 70 | Long rotation | 0.5 s × 2 |
| Finish (`フィニッシュ`) | 90 | Reverse every 3 s | none |

Finish uses a fixed 3-second reversal interval rather than the long-rotation 3–5 second jitter range unless the user changes its pattern/settings.

Initial placements after loading audio are a user-adjustable sample layout: stop 20%, tease 20%, normal 20%, climax 20%, finish 10%, stop 10%.

### 24.6 Persistence, settings files, and projects

1. Block definitions persist in browser settings.
2. A dedicated block-settings file contains block definitions only. Export and import must validate the complete file before applying it.
3. Import replaces all current definitions after confirmation. If replacement would leave current placements referencing missing definitions, warn the user; if they confirm force application, those placements are replaced with stop while preserving boundaries.
4. Project JSON embeds the definitions used by its placements so the project remains reproducible even if current browser definitions later change.
5. Backward compatibility with old project JSON is not required. Old projects may be rejected with a clear error rather than migrated.
6. CSV export continues to regenerate synchronously from current analysis, placements, definitions, settings, and seed, then validate motion and serialized CSV before download.

### 24.7 Reference CSV conversion

Reference CSV inspection remains read-only first. Conversion through `Sumireで編集する` stays deliberately low-cost and approximate: reuse existing segmentation where practical, map long stops to stop, and map active regions to existing built-in presets by average speed. Conversion does not create new user definitions. Confirmation, Undo, and retaining the reference for comparison remain required.

### 24.8 Validation and tests

Validation must cover definition count, stable IDs, built-in deletion protection, speed range 1–100 except stop 0, acceleration low/high and interval/cycle values, rest duration/count, pattern-specific fields, settings-file shape, project-embedded definitions, and missing-definition handling. Tests must cover definition editing applying to all placements, force deletion replacement, initial layout/defaults, each pattern, silence pause/resume, rest jitter/count reduction, seeded reproducibility, settings replacement, project embedding, and reference conversion mapping.


### 24.9 Random placement

Random placement is a quick way to produce a complete editable layout.

1. The user selects multiple block definitions as the draw pool. Selection uses equal probability with no weights.
2. The user sets minimum and maximum placement lengths in whole seconds; defaults are 5 seconds and 20 seconds. Each placement length is drawn uniformly in 1-second steps from the inclusive minimum–maximum range. Equal minimum and maximum values produce the previous fixed-length behavior.
3. If editing the minimum makes it greater than the maximum, automatically raise the maximum to the entered minimum. If editing the maximum makes it smaller than the minimum, automatically lower the minimum to the entered maximum. Do not leave an invalid range or require a separate correction.
4. Executing random placement replaces placements across the whole waveform after confirmation. Undo restores the previous placements.
5. The final remainder shorter than the drawn or minimum length remains as one shorter placement; do not redistribute the whole track to equal lengths.
6. By default, the same definition is not drawn consecutively. An allow-duplicates option permits consecutive draws of the same definition.
7. Random placement is disabled when fewer than two definitions are selected.
8. Pressing the action again redraws both definitions and placement lengths across the whole layout. Placement randomness is separate from motion-seed jitter so redraws do not require changing the motion seed.
9. Tests cover equal-pool selection behavior at the logic level, no-consecutive default, duplicate-allowed option, disabled state below two selections, inclusive length range and defaults, equal minimum/maximum fixed length, automatic range correction in both directions, final remainder, whole-track replacement, redraw, and Undo.

## 25. Visual design: pale-violet light theme

The redesign replaces the generic dark-blue, large-radius AI-default appearance with a Sumire-specific pale-violet identity. It is a presentation change only: audio analysis, block definitions, placements, motion generation, playback, reference CSV behavior, project/settings formats, and CSV export must not change.

### 25.1 Design character

- The application uses one light theme only, regardless of operating-system color scheme: pale-violet paper background, near-white panels, deep violet ink, and restrained lavender rules. Do not add a dark theme or theme switch in this redesign.
- Pale violet is concentrated in the logo, selection, playhead, focus, and primary actions.
- Avoid generic SaaS/AI styling: no dark-blue surfaces, blue glow, oversized rounded cards, heavy gradients, or decorative glass over data-dense areas.
- Panels use approximately 6 px radius, thin borders, and little or no shadow. Waveform and numeric areas remain opaque and readable.
- The Sumire wordmark may use a locally available serif stack for an editorial accent. UI text, controls, tables, and numbers use the existing system sans-serif stack. Do not load web fonts or other external assets.
- Preserve the existing circular logo and favicon.

### 25.2 Color tokens

Use CSS custom properties as the single source for light-theme colors. Component CSS and canvas drawing must consume the same semantic tokens rather than duplicating unrelated hard-coded colors. Set `color-scheme: light` and remove or neutralize dark-mode overrides so an OS dark setting cannot produce mixed colors.

Light theme starting palette:

- Background: `#FAF7FD`
- Panel: `#FFFFFF`
- Muted panel: `#EEE5F7`
- Border: `#D8C9E8`
- Text: `#352743`
- Muted text: `#7D6D8F`
- Primary violet: `#8F63BD`
- Bright violet: `#B789E8`
- Pale violet: `#DBC6F1`

Dark theme starting palette:

- Background: `#17131D`
- Panel: `#211A2B`
- Muted panel: `#282033`
- Border: `#453856`
- Text: `#F4EFFA`
- Muted text: `#B9AAC9`
- Primary violet: `#9B72CF`
- Bright violet: `#C9A8EF`
- Pale violet: `#E5D5FA`

Semantic colors remain distinguishable from the violet identity. Generated speed uses direction colors from section 26, reference CSV remains pink, errors remain red, and valid/success states remain green or another clearly non-error treatment. Optimize built-in block colors, borders, labels, selection, and text contrast for the light theme. Preserve user-defined colors as stored; do not silently rewrite them, but ensure labels and selection remain readable against light surfaces.

### 25.3 Controls and layout

- Primary file/output/random-placement actions use fully rounded pill buttons.
- Editing actions such as split, stop conversion, merge/delete, reorder, and Undo use ordinary near-square buttons with approximately 3 px radius.
- Inputs, selects, definition rows, and table controls use approximately 3 px radius. Do not use clipped-corner or other novelty button shapes.
- Keep the established workflow order: header, file intake, playback/simulation, waveform/block editor, block table, definition editor/settings/random placement, analysis settings, output/statistics, footer.
- Prefer CSS and wrapper/class changes over DOM reordering. Any layout regrouping must preserve keyboard order, labels, focus visibility, dropdown behavior, table resizing, overview dragging, waveform pointer interactions, and responsive wrapping.
- The waveform editor remains the visual center. Overview, integrated block labels, stereo lanes, speed/reference curves, selection, boundary handles, and playhead must remain legible on light surfaces.
- Definition preset buttons must never render white text on a white or near-white background.
- Preserve the exact privacy note and horizontal footer content.

### 25.4 Acceptance

- The redesign must not alter project JSON, block-settings JSON, definitions, placements, or exported CSV.
- Verify the same light appearance with the operating system/browser set to both light and dark preferences.
- Check empty, loaded, playing, selected-range, reference-CSV, error, disabled, and 200-definition states.
- Check desktop and narrow layouts, keyboard focus, dropdown menus, block-table resizing, overview frame dragging, waveform zoom/pan, definition editing, random placement, settings import/export, project restore, and CSV export.
- Run the full test suite and production build. Browser screenshots or equivalent visual checks must cover the light theme before completion.

## 26. Direction-colored generated speed curve

The generated speed curve encodes rotation direction by color, matching the playback meter: counterclockwise/left rotation is green and clockwise/right rotation is red. Direction `0` remains clockwise/right and direction `1` remains counterclockwise/left until real-device checking disproves that mapping.

- Aggregate direction together with minimum/maximum speed for each displayed pixel column. Do not stroke one path per audio/motion frame.
- A column containing only active left rotation uses green, starting from `#16A34A`.
- A column containing only active right rotation uses red, starting from `#DC2626`.
- A zoomed-out column containing both active directions uses dark yellow, starting from `#A16207`, indicating that direction changes are denser than the display resolution.
- A column with no active motion uses gray or pale orange for stopped speed. If a column contains both active motion and stopping, its active/mixed direction color takes precedence while the existing minimum-speed envelope continues to show the stop.
- Batch contiguous columns by color class where practical. Rendering cost must scale with canvas width and existing frame aggregation, not with the number of direction changes.
- Replace the orange generated-curve fill with a neutral pale-violet or gray translucent fill so it does not imply a third direction.
- Update the legend to identify left/green, right/red, mixed/dark-yellow, and stopped/gray-or-pale-orange without making the legend dominate the editor.
- Reference CSV remains pink: solid in read-only inspection and dashed after conversion. Direction coloring applies only to the generated curve.
- This is presentation only and must not change motion generation, playback simulation values, project/settings data, or CSV export.
- The curve must remain visually continuous at every zoom level. Fill pixel columns between motion-trace samples by holding the preceding rendered speed/direction until the next sample, and clamp viewport edges to the nearest available trace where appropriate. Empty columns inside the covered range must not create gaps.
- Direction coloring is intentionally approximate at display resolution. Smooth or merge very short color runs (about 1–2 px) into the surrounding/mixed class so alternating reversals do not become an unreadable red/green dashed line. Prefer a continuous rounded line over exact per-pixel direction fidelity.
- Draw adjacent color runs with slight overlap and round line joins/caps. A one-column run must still be visible and connected to neighboring segments.
- Acceptance includes very-high-zoom sparse-sample views and intermediate zoom where mixed and separated direction columns coexist; neither may show disappearing or dashed generated curves.
- Tests or focused logic checks cover left-only, right-only, mixed-direction, stopped-only, and active-plus-stopped pixel columns. Browser-check zoomed-in reversals, zoomed-out mixed columns, reference overlay, and long-track rendering responsiveness.

## 27. Definition editor usability and frequency controls

This section supersedes conflicting pattern, rest-count, fixed-reversal-interval, acceleration-cycle, and definition-editor requirements in earlier sections.

### 27.1 Definition file actions and ordering

- Keep existing definition-file export/import behavior, confirmation, missing-placement handling, and browser persistence.
- Right-align the definition-file actions in the definition editor area. Export uses the primary violet pill style; import remains secondary.
- Reorder definitions by drag and drop using a visible drag handle. Show the prospective drop position. Remove the up/down reorder buttons.
- Dragging must not trigger definition selection accidentally. Persist the resulting order. Reordering does not change placements, random-placement pool selection, or definition IDs.

### 27.2 Built-in reset

- Only built-in definitions show a small reset-to-default button inside the selected definition editor.
- Confirm before resetting. Reset name, color, speed/pattern values, frequencies, jitter toggles, silence behavior, and all other definition fields to the current built-in defaults.
- Do not change definition order or placements. User definitions have no reset button.

### 27.3 Rest frequency

- Replace rest count with integer `restFrequency` from 0 through 100. Zero disables scheduled rests.
- Map frequency logarithmically to a nominal rest-start interval: frequency 1 is about 120 seconds, 25 about 49 seconds, 50 about 19 seconds, 75 about 7.6 seconds, and 100 about 3 seconds.
- Derive the scheduled rest count from each placement duration and nominal interval. Rest duration remains a separate seconds field.
- Safety caps override the nominal interval: total scheduled-rest time is at most 30% of the placement, at least about 3 seconds of active motion remains between scheduled rests where placement duration permits, and rests avoid placement start/end edges. A short placement at frequency 100 must not remain stopped.
- Show an approximate interval hint beside the field. Frequency 0 displays no scheduled rests.
- `restJitterEnabled` is stored per definition and defaults on. When on, seeded jitter moves rest positions by up to about ±20% within safety constraints. When off, rests use equal nominal positions. Seed reroll affects only enabled jitter.

### 27.4 Patterns and reversal frequency

- Consolidate long rotation and fine reversal into one `reversal` pattern. The four non-stop patterns are reversal, stop-plus-rotation, acceleration, and constant speed.
- Add integer `reversalFrequency` from 0 through 10 to every non-stop definition, including acceleration and constant speed.
- Frequency 0 means no direction reversal. Frequencies 1 through 10 map logarithmically to nominal reversal intervals from about 10 seconds through about 0.75 seconds: 1≈10s, 3≈5.6s, 5≈3.2s, 7≈1.8s, 9≈1s, 10≈0.75s.
- Show an approximate interval hint beside the field.
- `reversalJitterEnabled` is stored per definition and defaults on. When on, each interval uses seeded jitter up to about ±20%, clamped to at least about 0.75 seconds. When off, intervals are exact nominal values. Seed reroll affects only enabled jitter.
- Reversal and stop-plus-rotation start clockwise/right. Acceleration and constant speed retain selectable start direction.
- Stop-plus-rotation inserts a 0.5-second stop between rotation segments. At reversal frequency 0 it still stops, using about 10-second same-direction rotation segments. At frequencies 1–10, segment duration follows reversal frequency and direction alternates after each stop.
- Acceleration no longer uses cycle count to reverse. Direction follows reversal frequency; low/high speed phase continues across reversal without resetting. Frequency 0 keeps the selected direction.
- Constant speed follows reversal frequency; frequency 0 keeps the selected direction.
- Placement boundaries reset pattern, rest, and reversal timers. Silence stopping and scheduled rests pause pattern/reversal timers; motion resumes from the paused state.

### 27.5 Built-in defaults

- Tease: speed 35, reversal pattern, reversal frequency 3, rest duration 2s, rest frequency 20.
- Normal: speed 50, reversal pattern, reversal frequency 4, rest duration 1s, rest frequency 35.
- Climax: speed 70, reversal pattern, reversal frequency 5, rest duration 0.5s, rest frequency 50.
- Finish: speed 90, reversal pattern, reversal frequency 5, rest frequency 0.
- Both jitter toggles default on. Existing name/color/silence defaults remain unless reset behavior above applies.

### 27.6 Migration and validation

- Migrate existing browser-persisted definitions, definition files, and project-embedded definitions instead of discarding them. Write only the new format after migration.
- Pattern migration: long rotation → reversal frequency 4; fine reversal → reversal frequency 9; stop-plus-rotation → reversal frequency 9 unless a fixed interval gives a nearer value; acceleration/constant retain pattern and direction.
- A legacy fixed reversal interval maps to the nearest reversal frequency. Legacy acceleration cycle count maps from its former reversal period (`accelerationIntervalSec × accelerationCycleCount × 2`) to the nearest reversal frequency.
- Legacy rest count maps 0→0, 1→20, 2→35, 3→50, 4→65, 5 or more→80.
- Missing legacy jitter toggles default on.
- Validate integer frequency ranges and boolean jitter fields. Invalid imported/persisted data must not silently corrupt current definitions.
- Remove obsolete rest-count, fixed-reversal-interval, and acceleration-cycle fields from new serialized data and editor UI after migration support is in place.

### 27.7 Acceptance

- Tests cover frequency mappings, short-placement rest caps, jitter on/off determinism, all four patterns, stop-plus-rotation frequency 0, acceleration phase continuity across reversal, constant-speed reversal, built-in reset, drag reorder logic where practical, and legacy migration from browser/settings/project shapes.
- Browser-check right-aligned file actions, primary export button, drag reorder/drop indicator, reset confirmation, frequency hints, and editor layout at desktop/narrow widths.

## 28. Save CSV and project beside the audio file

This section supersedes earlier ordinary-download behavior for CSV and project export only. Definition-file export remains an ordinary download.

### 28.1 Audio file handle

- When the browser supports the File System Access API, retain a session-only `FileSystemFileHandle` for the currently loaded audio file.
- Drag-and-drop intake obtains the handle from the audio item with `DataTransferItem.getAsFileSystemHandle()`. In mixed audio/project/reference drops, associate only the handle that corresponds to the audio file; never associate a project or reference-CSV handle as the audio location.
- The audio file-select action uses `showOpenFilePicker()` when available so it can retain the handle. Fall back to the existing file input when the API is unavailable or cannot be used for a reason other than user cancellation. User cancellation must not reopen a second picker or show an error.
- Replace the retained handle only after the new audio loads successfully. A failed load, project-only intake, or reference-only intake must not replace the handle belonging to the audio currently shown.
- Keep the handle only in memory for the current session. Do not serialize it into project JSON, browser storage, logs, or UI text, and do not expose or transmit a filesystem path.

### 28.2 Export dialog

- CSV export and project export use `showSaveFilePicker()` when both the API and a retained audio handle are available.
- Prepare and validate the export content and suggested filename synchronously before opening the picker, preserving the click's user activation. Do not insert unrelated asynchronous work before `showSaveFilePicker()`.
- Pass the retained audio handle as `startIn`, so the save dialog initially opens in the audio file's directory. The user may still choose another directory or filename in the dialog.
- Provide appropriate file types for CSV and project JSON and pass the generated name as `suggestedName`.
- Write through `createWritable()`, close the stream, and only then show success. The success message uses the actual saved handle name, which may differ from the suggested name.
- `AbortError` means the user cancelled: show no error and do not fall back to an ordinary download.
- Permission or write failures show a clear Japanese error and do not silently download a second copy.
- When the API or retained handle is unavailable, keep the existing ordinary-download fallback with the same generated filename.

### 28.3 Timestamp filename setting

- Add boolean generator setting `appendExportTimestamp`, default `true`.
- Show it in the output area as `ファイル名に日時を付ける`. Persist it with generator settings and include it in project settings like other generator settings.
- Legacy persisted/project settings without the field load as `true`. If present, it must be boolean; invalid values follow existing settings-validation behavior.
- When enabled, always append local time formatted `_yyyymmdd-hhmmss` with zero padding. The save-dialog flow cannot reliably pre-check whether the suggested name already exists, so do not make the timestamp conditional on a collision check.
- CSV name: `<audio-base><outputSuffix>_<yyyymmdd-hhmmss>.csv`, for example `track_UFO_20261226-033419.csv`.
- Project name: `<audio-base>_<yyyymmdd-hhmmss>.ufocsv.json`, for example `track_20261226-033419.ufocsv.json`.
- When disabled, preserve legacy names `<audio-base><outputSuffix>.csv` and `<audio-base>.ufocsv.json`. Selecting an existing file in the save dialog follows the browser/OS overwrite confirmation.
- Preserve the audio base name as far as possible. Replace only characters invalid in a filename; do not apply the output-suffix fallback (`_UFO`) to the audio base name.

### 28.4 Acceptance

- Unit tests cover timestamp formatting/naming for CSV and project, timestamp on/off, legacy setting default/validation, audio-handle association in mixed intake where practical, cancellation, write success/failure, and fallback selection.
- Browser-check in Chrome or Edge: drag-and-drop audio, file-picker audio, save dialog initially opening beside the audio, suggested names, cancel, timestamp on/off, overwrite confirmation with timestamp off, and ordinary-download fallback when no handle/API is available.
- Existing synchronous CSV regeneration/validation before export must remain intact.

## 29. Collapsible definition editor above playback

This section supersedes the previous placement of the stimulation-block definition editor and the previous random-placement minimum-length default. It does not add a quick mode.

### 29.1 Placement and accordion behavior

- After audio analysis is available, place the stimulation-block definition section above the playback section. Before audio is loaded, do not show the section.
- The section heading row contains an accordion toggle labeled `刺激ブロック定義` with a clear open/close indicator. Use a real button with `aria-expanded` and `aria-controls`; do not nest the random-placement button inside the toggle.
- The accordion is collapsed on first use. Persist the expanded/collapsed state in browser storage (for example `sumire.definition-editor-expanded.v1`) and restore it on later visits. Invalid or unavailable stored state falls back to collapsed. Do not include this UI state in project JSON.
- Expanding reveals the existing definition list/editor, definition-file actions, and random-placement settings UI without changing their behavior.
- Keep the editor mounted or otherwise preserve its local state while collapsed, including selected definition, random pool checks, minimum/maximum lengths, and duplicate option. Collapsing and reopening must not reset those values.

### 29.2 Random-placement buttons and defaults

- While collapsed, show a `ランダム配置` button to the right of the accordion heading. It executes random placement using the current pool and length/duplicate settings inside the accordion.
- While expanded, hide the heading-row random-placement button and keep the existing random-placement execution button below the settings, preserving the top-to-bottom UI flow.
- The random pool still defaults to every non-stop definition checked. Change the default minimum placement length from 5 seconds to 10 seconds; maximum remains 20 seconds. Existing range correction, remainder, no-consecutive-duplicate default, duplicate option, redraw, and Undo behavior remain.
- If fewer than two pool definitions are selected, both random-placement buttons remain disabled with the existing explanation available in the expanded settings.

### 29.3 Replacement confirmation

- Skip the whole-placement replacement confirmation only while the current placements are still the untouched initial layout for the loaded audio: stop 20%, tease 20%, normal 20%, climax 20%, finish 10%, stop 10%, with the same definition IDs and boundaries produced by the default-layout generator.
- In every other placement state, including after random placement, manual block editing, project restoration with non-initial placements, or reference conversion, show the existing confirmation before replacing all placements.
- Determine this from placement definition IDs and boundaries, not from a one-time session flag. If placements are edited back to exactly the initial layout, confirmation may be skipped again. Definition-value edits alone do not make the placement layout non-initial.
- Undo must still restore the previous placements after a no-confirmation first random placement.

### 29.4 Acceptance

- Tests cover persisted accordion state parsing/fallback, collapsed/expanded random-button visibility logic where practical, default 10/20 lengths, initial-layout detection, and confirmation required/skipped decisions.
- Browser-check desktop and narrow widths: section above playback, collapsed first visit, state restored after reload, heading random button only while collapsed, inner random button while expanded, preserved pool/length state after collapse/reopen, no-confirmation first random placement, confirmation on the second, and Undo.

## 30. Silence-stop shortcut beside random placement

### 30.1 Checkbox placement and appearance

- Add a subtle checkbox labeled `無音区間はなるべく停止する` immediately to the right of the random-placement button.
- While the definition accordion is collapsed, it appears to the right of the heading-row random-placement button.
- While expanded, the inner random-placement action row is right-aligned, with the random-placement button followed by the same checkbox on its right.
- Use smaller, muted styling than the primary random-placement button so the checkbox does not compete visually. Keep it readable and operable at narrow widths, wrapping without overlap when necessary.

### 30.2 Threshold behavior

- The checkbox is a shortcut for the existing generator setting `silenceThresholdDb`; do not add a separate persisted boolean.
- It is checked exactly when `silenceThresholdDb === -35`. It is unchecked for automatic (`null`) and for every other manual threshold.
- Checking it immediately sets `silenceThresholdDb` to `-35`. Unchecking it immediately sets `silenceThresholdDb` to `null`, shown as an empty/automatic threshold field in settings.
- If the threshold is manually edited in settings to `-35`, the checkbox becomes checked. Editing it to another value or clearing it unchecks the checkbox. Checking the box overwrites another manual threshold with `-35`; unchecking after that returns to automatic rather than restoring the overwritten value.
- Persist and project-save the resulting threshold through the existing generator-settings flow. Motion regeneration and export must use the updated threshold through the existing settings path.
- This shortcut changes only silence detection threshold. It does not change per-definition `silenceMoves`, block placements, random pool/length settings, or analysis source.

### 30.3 Acceptance

- Tests cover checked-state derivation for `-35`, `null`, and another manual value, plus check/uncheck transitions to `-35`/`null` where practical.
- Browser-check collapsed and expanded layouts, right-aligned inner action row, checkbox position/style, settings-field synchronization in both directions, motion/export using the changed threshold, and narrow-width wrapping.
