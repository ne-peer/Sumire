# UFOTW CSV Local Generator

A local web application for generating UFOSA-compatible CSV files for UFOTW from local audio files. All audio decoding, analysis, editing, and CSV generation stay local in the browser.

## Current Status

The local MVP is implemented through Stage 6: local audio analysis, motion generation, waveform/block editing, CSV export, project JSON export/import, settings persistence, and final validation are available. See [`docs/STATE.md`](docs/STATE.md) and [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for details.

## Usage

1. Start the app with `npm run dev`.
2. Choose or drag a local WAV, MP3, FLAC, M4A, OGG, AAC, or Opus file into the loader.
3. Review the default 30% stop / 30% normal / 40% finish blocks.
4. Drag block boundaries, split or merge blocks, change block types, or drag over the waveform and convert a range to a stop block.
5. Adjust thresholds in the number/text inputs. Invalid values are shown as warnings and are not used for export.
6. Review the speed curve and motion statistics.
7. Export a UFOSA-compatible CSV. The file name uses `<audio basename><configured suffix>.csv`; the initial suffix is `_UFO`.
8. Export project JSON with the project button. Import the JSON again, then load the matching audio file to restore blocks and settings, or import it while the matching audio is already loaded.

All audio loading, decoding, analysis, editing, and project processing stay in the browser. No audio or project data is uploaded.

CSV output is headerless `time,direction,speed`, uses 100 ms units, and ends with a stop row. Export is blocked when motion or settings validation fails.

## Requirements

- Node.js (tested with v24)
- npm

## Commands

```bash
# Install dependencies
npm install

# Start the local development server
npm run dev

# Run unit tests
npm test

# Run tests in watch mode
npm run test:watch

# Type-check only
npm run typecheck

# Build for production
npm run build

# Preview the production build locally
npm run preview
```

## Project Structure

```text
src/
  audio/      # Local audio decoding and 100 ms frame analysis
  blocks/     # Block model and editing logic
  motion/     # Intensity, rest, direction, and speed ramp generation
  csv/        # CSV serialization, validation, and statistics
  project/    # Project JSON serialization and settings validation
  ui/         # React UI components
  appInfo.ts  # Basic application metadata
  main.tsx    # Entry point
  index.css   # Base styles
```

## Documentation

Read these documents in order before making changes:

1. `AGENTS.md`
2. `docs/STATE.md`
3. `docs/IMPLEMENTATION_PLAN.md`
4. `docs/SPEC.md`
5. `docs/DECISIONS.md`
6. `docs/PDCA.md`
