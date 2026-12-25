# PDCA, Evaluation, and Change History

This document records feedback, evaluation scores, experiments, and changes so rotating AI agents can improve the generator without relying on chat history.

## 1. Purpose

The key question is how good the first automatic generation is and how feedback raises its score.

Do not record feedback only as “good” or “bad.” Record scores by category, concrete problem ranges, statistics, manual correction effort, and the next change to try.

Classify each change as one of:

- Specification change
- Default-value change
- Algorithm change
- UI change
- Bug fix

## 2. Evaluation rubric

Total: 100 points.

| Category | Points | What to check |
|---|---:|---|
| Moves where it should | 25 | Does it avoid awkward stops during play sections? |
| Stops where it should | 20 | Does it stop during explanation, silence, and unsuitable ranges? |
| Intensity gradient | 20 | Does intensity rise naturally with track position and excitement? |
| Direction reversal and rotation duration | 15 | Is reversal too frequent? Is one-direction rotation long enough? |
| Audio synchronization feel | 10 | Does movement align with speech and pause boundaries? |
| Low manual-correction burden | 10 | Can the user fix the result with only a few block edits? |

Rough score guides:

- Unrelated template CSV: 30–40
- Waveform version that moves while speech is present: about 60, passing level
- Default blocks plus speed gradient: 65–75
- After manual stop-block correction: 80–90
- Future context assist: should raise the initial score before manual correction

These are planning estimates, not measured results.

## 3. Feedback record template

```markdown
### YYYY-MM-DD Track name or anonymous ID

- Audio duration:
- Track type: story / finish / other
- Settings used:
  - Default blocks:
  - Speed ranges:
  - Minimum direction hold:
  - Stimulation load threshold:
  - Forced rest duration:
  - Silence detection:
- Manual corrections:
  - Number of edited ranges:
  - Main corrections:
- Statistics:
  - Active ratio:
  - Mean / median / maximum speed:
  - Direction flip count:
  - Median / minimum direction hold:
  - Longest continuous active run:
  - Rest count:
- Scores:
  - Moves where it should: /25
  - Stops where it should: /20
  - Intensity gradient: /20
  - Direction reversal and rotation duration: /15
  - Audio synchronization feel: /10
  - Low manual-correction burden: /10
  - Total: /100
- What worked:
- What felt wrong:
- Specific problem ranges:
- Next change to try:
- Change category: specification / defaults / algorithm / UI / bug
```

Do not share real audio-work names or private content externally unless necessary. Treat feedback records as local project data.

## 4. PDCA process

### Plan

- State the problem and reason for change.
- Identify which evaluation category should improve.
- Classify the change.
- Check affected modules and documents.

### Do

- Implement the smallest change that tests the hypothesis.
- Record settings and version before/after.
- Run relevant tests.

### Check

- Regenerate CSV for the same track or a similar track type.
- Compare statistics.
- Score with the rubric.
- Check whether manual correction effort decreased.

### Act

- If improved, update defaults or specification.
- If worse, revert or narrow the condition.
- Record the result in this file and, when a decision changes, in `docs/DECISIONS.md`.

## 5. Change request template for another agent

```markdown
## Change request

### Background

### Current problem

### Feedback record

### Requested change

### Must not change

- Do not send audio externally.
- Do not change the CSV format.
- Do not output speed outside 20–90.
- Keep minimum direction hold at 1.0 second.
- Do not add the attachment coefficient to the generator.

### Acceptance criteria

### Tests to run
```

## 6. Experiment log

| Date | Target | Change | Result | Decision |
|---|---|---|---|---|
| 2026-12-23 | Specification | Chose local web app, default blocks tease/normal/finish at 30/30/40, normal speed 30–80, absolute limits 20–90 | MVP specification created | Implement with external AI agents |
| 2026-12-23 | Documentation | Added `AGENTS.md`, English canonical documents, and state handoff process | Repository prepared for rotating agents | Use English documents as AI-facing source of truth |
| 2026-12-24 | Block model | Real-device testing prompted adjustable stimulation definitions, fixed speeds, explicit patterns, rest duration/count, and per-definition silence behavior | Specification finalized in SPEC section 24 | Implement Stages 16–19 before design redesign |

### 2026-12-23 Real-track MVP feedback

- Track: anonymous, 8:41 audio.
- Blocks tested: tease 30%, normal 30%, finish 40%.
- Result: generation and export succeeded; owner judged the result promising.
- Observed statistics: tease duty 97.4%, mean speed 33.7; normal duty 91.0%, mean speed 50.6; finish duty 85.5%, mean speed 72.0.
- Problem: every forced rest was exactly 2.0 seconds and finish rests recurred at predictable intervals, creating a mechanical feel.
- Problem: project JSON drag and drop produced an unsupported-audio-format error.
- Requested: integrated editing-screen playback/seeking/simulation, signed speed meter, seeded variation, and friendly unified file intake.
- Decision: implement Stages 7–10 in `docs/IMPLEMENTATION_PLAN.md` before further parameter tuning.

## 7. Change history

### 2026-12-24 Stages 16–19 specification

- Specified adjustable stimulation block definitions, pattern motion, rest duration/count, per-definition silence behavior, definition settings files, and project-embedded definitions.
- Former finish becomes climax; new finish defaults to speed 90, fixed 3-second reversal, and no rests.
- Old project backward compatibility is not required. Reference conversion remains low-cost mapping to built-in presets.
- Change category: specification / planned breaking model change.
- Added random placement to Stage 18: equal draw from multiple definitions, 15-second default placement length, no consecutive duplicate by default, duplicate-allowed option, whole-track replacement with Undo, and redraw.

### 2026-12-23 Stage 12

- Added read-only reference CSV inspection, approximate block conversion, privacy note, and package-version footer.
- Change category: UI change / feature addition / documentation.

### 2026-12-23 Stage 11

- Refined editor layout, default blocks, block dropdown identification, resizable block list, and branding.
- Added logo and favicon references.
- Change category: UI change / documentation.

### 2026-12-23 Stage 10

- Completed full workflow acceptance for Stages 7–9 and updated Japanese usage documentation.
- Added legacy missing-motionSeed compatibility and muted warm block palette.
- Change category: documentation / UI change / bug fix.

### 2026-12-23 Stage 9

- Added deterministic seeded motion variation for rest cycles, direction holds, and ramp offsets.
- Added same-seed reproducibility and different-seed variation tests.
- Change category: algorithm change / UI change.

### 2026-12-23 Stage 8

- Added integrated browser playback, seek controls, range loop, synchronized playhead, and signed current-motion meter.
- Added split-at-playhead and stop conversion helpers using existing block operations.
- Added synthetic tests for motion-state lookup and waveform click-versus-drag decisions.
- Change category: UI change / feature addition.

### 2026-12-23 Stage 7

- Added unified drag/drop classification for audio, project JSON, unsupported files, and mixed audio/project intake.
- Added unit coverage for classification and mixed-file decisions.
- Change category: UI change / bug fix.

### 2026-12-23 Stage 6

- Completed local CSV/project export and browser settings persistence.
- Added final block, settings, and motion validation before CSV download.
- Added clear invalid-project and audio-decode errors.
- Fixed speed-envelope visualization and temporary numeric-input behavior as Stage 5 review fixes.
- Change category: UI change / bug fix / MVP workflow completion.

### 2026-12-23 Documentation version 0.1

- Created English specification, decisions, and PDCA documents.
- Removed parallel Japanese specification documents from the repository to avoid double maintenance.
- Added `AGENTS.md` for rotating AI agents.
- Added `docs/STATE.md` as the handoff record.
- Decided that implementation is handled by external AI agents and specification/PDCA management is handled by Sumire.

## 2026-12-25: Definition controls feedback

Owner missed the existing definition export/import buttons, requested right alignment and primary export styling, drag-and-drop ordering without up/down buttons, and a small built-in reset button. Rest count felt too literal, so rest frequency 0–100 was adopted with short-placement safety caps. Fixed reversal interval was replaced by reversal frequency 0–10 across all non-stop patterns, including acceleration and constant speed. Jitter toggles are per definition. Validate frequency feel and preset defaults on real device after Stage 23.

## 2026-12-26: Export location feedback

Owner requested CSV/project output beside the loaded audio file, with `_yyyymmdd-hhmmss` appended after the suffix by default and an option to disable it for overwrite behavior. Ordinary browser downloads cannot know the audio path, and a file handle does not expose its parent directory for silent writing. The selected compromise is the Chromium save-dialog flow: retain the audio handle at intake and use it as `startIn`, accepting one save confirmation per export. Validate initial directory, cancellation, overwrite, timestamp on/off, and fallback in Stage 24.

## 2026-12-26: Definition-editor complexity feedback

Owner felt the many difficult settings made Sumire look hard to use. The response is presentation-only: move definitions above playback, collapse them by default with remembered state, and keep random placement available from the collapsed heading. Expanded behavior stays the same, editor state is preserved while collapsed, random length defaults become 10–20 seconds, and replacement confirmation is skipped only for the untouched initial layout. Validate that the first screen feels simpler without making definition editing or random settings harder to find.

## 2026-12-26: Silence threshold shortcut feedback

After Stage 25 UI approval, owner requested a less prominent silence-stop checkbox beside random placement and right alignment of the expanded random action row. The checkbox maps directly to the existing threshold setting (`-35 dB` when checked, automatic when unchecked), avoiding another hidden state. Validate settings-field synchronization and that the muted checkbox remains discoverable without competing with the primary button.
