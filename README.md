# UFOTW CSV Local Generator

A local web application for generating UFOSA-compatible CSV files for UFOTW from local audio files. All audio decoding, analysis, editing, and CSV generation stay local in the browser.

## Current Status

Stage 1 (project scaffold) is in place. Audio analysis, block editing, motion generation, and CSV export are not implemented yet. See [`docs/STATE.md`](docs/STATE.md) and [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for details.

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
  audio/      # Audio decoding and analysis (future stage)
  blocks/     # Block model and editing logic (future stage)
  motion/     # Intensity, rest, direction, and speed ramp generation (future stage)
  csv/        # CSV serialization, validation, and statistics (future stage)
  project/    # Project JSON serialization (future stage)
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
