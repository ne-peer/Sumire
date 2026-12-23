# Project State

This file is the handoff record for rotating AI coding agents. Read it before starting work and update it after every substantial task.

## Current status

- Date: 2026-12-23
- Phase: Stage 2 complete (core domain logic)
- Platform: local web app
- Repository documents: English only
- Next task: Stage 3 in `docs/IMPLEMENTATION_PLAN.md` — audio loading and analysis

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

Implement only Stage 3 in `docs/IMPLEMENTATION_PLAN.md`: audio loading and analysis.

Implement local audio file picker/drag-and-drop, Web Audio API decoding, 100 ms analysis frames, left/right channel metrics, main-channel selection (`auto`, `left`, `right`), smoothed excitement score, synthetic-audio/fixture tests, and basic UI summary. Do not implement full block editing GUI or final motion generation tuning in Stage 3.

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
