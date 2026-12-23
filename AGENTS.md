# AGENTS.md

This repository is developed by multiple AI coding agents in rotation. The human owner may switch agents frequently because each agent is used mainly within its free tier. Treat the documents in `docs/` as the shared memory between agents.

## Read this first

To save tokens, do not re-read every document for every task.

- In a new agent/session, or after context compaction makes prior reading unreliable, read these files in order:
  1. `docs/STATE.md` — current implementation state, last completed work, next task, known issues, and handoff notes.
  2. `docs/IMPLEMENTATION_PLAN.md` — staged implementation plan and checkpoints.
  3. `docs/SPEC.md` — canonical implementation specification.
  4. `docs/DECISIONS.md` — product decisions, rationale, rejected alternatives, and non-negotiable constraints.
  5. `docs/PDCA.md` — evaluation criteria, feedback process, experiment log, and change history.
- In the same session, re-read `docs/STATE.md` before each new stage because it may have changed. Read only the relevant stage/section of `docs/IMPLEMENTATION_PLAN.md` and search/read only relevant sections of `SPEC.md`, `DECISIONS.md`, and `PDCA.md`.
- If a document changed since it was read, read the changed/relevant sections. If uncertainty remains, read more rather than guessing.

These English documents are the only specification documents maintained in this repository. Do not create parallel Japanese specification documents in the repository. Japanese history and nuance are maintained outside the repository by Sumire.

If documents conflict, do not silently choose one. Record the conflict in `docs/STATE.md`, follow the more recent explicit decision in `docs/DECISIONS.md` if one exists, and otherwise ask the human owner.

## Language policy

- Repository technical documents in `docs/` are maintained in English only.
- The root `README.md` is a user-facing document and is maintained in Japanese, following the format of the sibling WhiteRoom repository.
- Code, identifiers, comments, commit messages, and technical documentation should be in English unless there is a specific reason not to.
- User-facing UI text may be Japanese.
- Preserve important Japanese product terms in the glossary in `docs/SPEC.md` when translation could lose nuance.
- The human owner generally does not edit these documents directly. Keep them accurate enough for the next AI agent to continue without relying on chat history.

## Project summary

Build a local web app that generates UFOSA-compatible CSV files for UFOTW from a local audio file. Both sides use the same movement. Playback is done with Dankelheit.

Core philosophy:

> Prefer moving over stopping awkwardly.

The passing level is: while speech is present, the device keeps moving in a way that follows the waveform. The user can then manually convert explanation parts, silence, or other unsuitable ranges into stop blocks in the GUI.

## Non-negotiable constraints

- Audio must stay local. Do not upload audio, transcripts, or derived private content to external services.
- Do not add cloud processing, accounts, analytics, or telemetry unless the human owner explicitly approves it.
- CSV format is headerless `time,direction,speed`.
- CSV time unit is 100 ms.
- Direction is `0` or `1`.
- Speed is `0` or an integer from 20 to 90.
- Normal speed gradient is 30 to 80. Speeds 20–29 and 81–90 are exceptional.
- Minimum direction hold is 1.0 second.
- Do not copy 0.5-second direction reversals as normal behavior.
- Do not add an attachment coefficient to the generator. The coefficient is adjusted during playback in Dankelheit.
- Do not auto-segment blocks using silence alone.
- Default blocks are: first 30% stop, middle 30% normal, remaining 40% finish.
- Threshold settings must be editable through text/number inputs from the MVP onward.
- Context assist using transcription and an LLM is a future feature. Design extension points, but do not implement it in the MVP unless explicitly requested.
- Direction `0` is treated as clockwise/right rotation and direction `1` as counterclockwise/left rotation until real-device checking disproves it.
- Playback, seeking, playhead, and signed speed-meter simulation belong in the editing screen, not a separate simulator.
- Rest and reversal timing must use seeded bounded variation; do not return to fixed predictable timing. The same seed and inputs must reproduce the same motion.

## Stimulation model constraints

These are product requirements, not implementation details:

- Stimulation strength depends on both speed and how long rotation continues in one direction.
- Longer rotation in one direction produces stronger stimulation.
- Frequent direction reversal does not meaningfully increase stimulation.
- Excessive reversal becomes repeated micro-stops and can make stimulation almost disappear.
- Teasing can be effective at low speed without stopping.
- Even during finish, continuous movement for too long can numb sensation and reduce sensitivity, so moderate rests are necessary.
- Use one consistent rest/stimulation-load rule across block types. Higher speed should accumulate load faster and therefore trigger rests sooner.

## Working rules for rotating agents

- Assume another agent may continue your work next. Leave the repository in a clean, understandable state.
- Before editing, check `git status` and do not overwrite unrelated uncommitted changes.
- Work on one coherent task at a time. For MVP implementation, complete only the requested stage in `docs/IMPLEMENTATION_PLAN.md` and stop at its checkpoint unless the human owner explicitly asks to continue.
- Do not make broad unrelated refactors while implementing a feature or fixing a bug.
- Prefer small, reviewable commits with clear messages.
- Do not let multiple agents edit the same files simultaneously. If the working tree contains changes you did not make, inspect them and preserve them unless instructed otherwise.
- When a free-tier limit is approaching, stop at a safe checkpoint rather than leaving half-finished code. Update `docs/STATE.md` with exactly what remains.
- Do not claim a task is complete unless the relevant tests or checks have been run, or clearly state what could not be verified.

## Documentation duties

Update documentation in the same change whenever behavior, architecture, defaults, or decisions change.

- Update `docs/STATE.md` at the end of every substantial task:
  - date
  - agent/tool used, if known
  - completed work
  - files changed
  - tests run and results
  - known issues
  - next recommended task
  - any decision that needs human confirmation
- Update `docs/SPEC.md` when the intended behavior changes.
- Update `docs/DECISIONS.md` when a product or architecture decision is made, changed, or rejected.
- Update `docs/PDCA.md` when user feedback, evaluation scores, experiments, or parameter changes are recorded.
- Do not rewrite history to hide a superseded decision. Mark it as superseded and explain why.

## Implementation guidance

Recommended stack:

- React
- TypeScript
- Vite
- Canvas or SVG for waveform and block editing
- Web Audio API for local audio decoding
- Web Worker for heavy analysis if needed

Keep these responsibilities separate:

- audio decoding and analysis
- block model and editing
- intensity/excitement calculation
- rest scheduling
- direction scheduling
- speed ramping
- CSV serialization and validation
- project JSON serialization
- UI components

Future context assist must return block suggestions with type, range, confidence, reason, and source. It must not bypass manual block editing or silently finalize uncertain blocks.

## Testing expectations

Add or update tests for:

- CSV serialization: UTF-8 BOM, CRLF, no header, final stop row
- CSV validation: monotonic time, direction values, speed range
- default block split: 30% / 30% / 40%
- block editing invariants
- minimum direction hold of 1.0 second
- speed clamping to 20–90
- rest scheduling: higher speed triggers rests sooner
- main-channel selection for stereo audio with different left/right speech

Do not commit real audio works or private CSV samples unless the human owner explicitly approves it. Use synthetic audio or small generated fixtures for tests.

## Definition of done

A task is done when:

1. The requested behavior is implemented or the blocker is clearly documented.
2. Relevant tests pass, or failures are explained.
3. CSV output still satisfies the format and safety constraints.
4. `docs/STATE.md` is updated for the next agent.
5. Any specification or decision change is recorded in the appropriate document.
6. The final report states what changed, what was verified, and what remains.

## Final report

Keep the final report concise, normally within 20 lines. Put detailed handoff information in `docs/STATE.md`, not in the chat report. Report only completion status, test/build results, known issues, important design decisions needing review, suggested commit message, and exact next stage. Do not list every changed file or repeat implementation details already recorded in `docs/STATE.md`. Expand only when a design decision materially affects product behavior, user experience, safety, or later stages.
