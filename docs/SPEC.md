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
