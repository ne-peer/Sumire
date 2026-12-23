# Project State

This file is the handoff record for rotating AI coding agents. Read it before starting work and update it after every substantial task.

## Current status

- Date: 2026-12-23
- Phase: MVP implementation not started
- Platform: local web app
- Repository documents: English only
- Next task: Stage 1 in `docs/IMPLEMENTATION_PLAN.md` — scaffold the local web app only

## Current decisions

- Audio stays local.
- CSV is UFOSA-compatible, headerless `time,direction,speed`, time unit 100 ms.
- Normal speed gradient is 30–80; absolute generated limits are 20–90.
- Minimum direction hold is 1.0 second.
- Default blocks are 30% stop, 30% normal, 40% finish.
- Attachment coefficient is adjusted during playback, not in the generator.
- Context assist is a future feature.
- Thresholds are editable through text/number inputs from the MVP.
- Repository documents are English only. Japanese history is maintained outside the repository by Sumire.

## Last completed work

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

Implement only Stage 1 in `docs/IMPLEMENTATION_PLAN.md`: project scaffold.

Do not implement audio analysis, motion generation, block editing, or CSV export in Stage 1. Stop at the Stage 1 checkpoint, run tests and production build, update this file, and report the suggested commit message and exact next stage.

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
