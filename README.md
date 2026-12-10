# Molding Profile Designer

[![CI](https://github.com/jpstroop/molding_designer/actions/workflows/ci.yml/badge.svg)](https://github.com/jpstroop/molding_designer/actions/workflows/ci.yml) [![Coverage](https://codecov.io/gh/jpstroop/molding_designer/graph/badge.svg)](https://codecov.io/gh/jpstroop/molding_designer) [![License](https://img.shields.io/github/license/jpstroop/molding_designer)](LICENSE) [![Latest release](https://img.shields.io/github/v/tag/jpstroop/molding_designer?sort=semver&label=release)](https://github.com/jpstroop/molding_designer/tags)

Try it at [jopast.io/dtaw/moldings](https://jopast.io/dtaw/moldings/).

A browser tool for designing molding profiles. Build a profile from thirteen elements, such as fillets, beads, coves and ogees, arrange and resize them on a grid, and the designer names and codes the result using John Whelan's systematic naming from *The Wooden Plane* (1993).

## What it does

- Designs a profile on one edge of a board, or on both edges, mirrored or different, with an element on the center line between them.
- Names and codes every profile, and starts a design from a code such as `QOB`.
- Prints a full-size template, with a mirror image for the other end of the board.
- Keeps your profiles in the browser as you work, and saves them as JSON files to keep or share.
- Undo and redo.

Measurements are in inches.

## Use

**Starting.** On a first visit it shows a sample profile. The sample is saved as soon as you change it. New starts an empty profile and Start from a code starts one from a code such as `QOB`; each is a new saved profile, and the one you were on stays saved.

**My profiles.** Profiles save in the browser as you work, so there's no Save button. A profile is first saved under its code, such as "FRF". The open profile's name shows beside the title, with Saved once your latest change is kept; click the name to rename it. Save as new saves a copy of what's open under a new name and opens it; the original keeps every change up to then, and later changes go to the copy. My profiles lists the saved profiles, to open, rename, download or delete one. Profiles stay in this browser on this device, and clearing the browser's data deletes them, so use Back up all now and then to keep a copy in one file. Open file… opens a profile file or a backup: a profile opens as a saved profile named after the file, and a backup adds its profiles, skipping any already saved. A name that's already taken gets the next free number, such as "FRF (2)", and a taken "FRF (2)" becomes "FRF (3)".

**Files.** Download in My profiles saves one profile as a file named after it, such as `crown-cornice.json`, to keep or share. Back up all saves every profile in `molding-profiles.json`.

**File formats.** Both kinds of file are JSON, described by JSON Schemas that list each field, what it means and its default: [`molding-profile.schema.json`](https://jopast.io/dtaw/schemas/molding-profile.schema.json) for one profile and [`molding-profiles.schema.json`](https://jopast.io/dtaw/schemas/molding-profiles.schema.json) for a backup. Files the designer saves name their schema in a `$schema` key, so editors such as VS Code check them and suggest fields as you type. The schemas are in `schema/`, and in the package as `molding-designer/schema/molding-profile.schema.json` and `molding-designer/schema/molding-profiles.schema.json`.

## Running Locally

Requires Node.js. To start it locally:

```bash
npm install
npm run dev
```

Other commands:

- `npm test`: the unit and component tests.
- `npm run gates`: formatting, lint, type check, and the tests with coverage.
- `npm run build`: the static site, in `dist/`.
- `npm run build:lib`: the React component, in `lib/`.
- `npm run e2e`: browser smoke tests in Chrome, WebKit and Firefox (run `npx playwright install webkit firefox` once first).

## Deployment in another site

The package also builds a React component, `MoldingDesigner`, into `lib/` (`npm run build:lib`, which runs on install). Install it from GitHub at a release tag, with React 19 alongside:

```bash
npm install github:jpstroop/molding_designer#<tag>
```

```tsx
import "molding-designer/style.css";
import { MoldingDesigner } from "molding-designer";

<MoldingDesigner />;
```

## Sources

See `BIBLIOGRAPHY.md`.

## License

GNU Affero General Public License, `AGPL-3.0-or-later`.
