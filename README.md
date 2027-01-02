# Molding Profile Designer

[![CI](https://github.com/jpstroop/molding_designer/actions/workflows/ci.yml/badge.svg)](https://github.com/jpstroop/molding_designer/actions/workflows/ci.yml) [![Coverage](https://codecov.io/gh/jpstroop/molding_designer/graph/badge.svg)](https://codecov.io/gh/jpstroop/molding_designer) [![License](https://img.shields.io/github/license/jpstroop/molding_designer)](LICENSE) [![Latest release](https://img.shields.io/github/v/tag/jpstroop/molding_designer?sort=semver&label=release)](https://github.com/jpstroop/molding_designer/tags)

Try it at [jopast.io/dtaw/moldings](https://jopast.io/dtaw/moldings/).

A browser tool for designing molding profiles. Build a profile from thirteen elements, such as fillets, beads, coves and ogees, arrange and resize them on a grid, and the designer names and codes the result using John Whelan's systematic naming from _The Wooden Plane_ (1993).

## What it does

- Designs a profile on one edge of a board, or on both edges, mirrored or different, with an element on the center line between them.
- Names and codes every profile, and starts a design from a code such as `QOB`.
- Prints a full-size template on letter paper, with a mirror image for the other end of the board and a table giving each element's sizes, where it starts and stops, and the radius of any circular curve, for picking a hollow or round. Drawings too wide to fit upright print sideways on the same upright sheet; ones that fit neither way are shrunk to fit and marked "Not to scale".
- Saves profiles in the browser with New, Open, Save, Save as, Rename and Delete, and opens and downloads them as JSON files.
- Undo and redo.

Measurements are in inches.

## Use

**Starting.** Each visit starts with a sample profile, "Untitled" until you save it; its first Save asks for a name, offering its code, such as "FRF". If you have saved profiles, it first asks "Open a saved profile?", listing them most recently saved first; Start with the sample keeps the sample. Reloading the page in the same tab reopens the profile you had open instead. On a phone, the first visit also says that the designer works best on a laptop, desktop computer or tablet; once closed, that notice doesn't come back. Start from a code starts a new saved profile from a code such as `QOB`, named after the code.

**Your profiles.** The profile tools hold the file actions. On a phone, the profile's name, Save, Undo and Redo share one row under the title, and Menu holds the other file actions, along with Start from a code, Print template and the theme switch. Save saves your changes to the open profile; a dot beside its name marks changes not yet saved, and New, Open, Delete and Start from a code ask before losing them, as does closing the page. Autosave, off until you turn it on, saves changes as you work instead. New asks for a name and starts an empty profile. Save as saves a copy under a new name and opens it, leaving the original as it was last saved. Click the name, or use Rename, to rename the profile. Delete deletes the open profile and goes back to the sample, untitled. Open lists the saved profiles, to open, download or delete one, and opens a profile file, saved under the file's name. Profiles stay in this browser on this device, and clearing the browser's data deletes them, so use Back up in Open now and then to keep a copy in one file; Restore… adds a backup's profiles, skipping any already saved. A name that's already taken asks whether to replace the other profile or keep both, which numbers the new name, such as "FRF (2)".

**Files.** Download in Open saves one profile as a file named after it, such as `crown-cornice.json`, to keep or share. Back up saves every profile in `molding-designer-backup.json`.

**File formats.** Both kinds of file are JSON, described by JSON Schemas that list each field, what it means and its default: [`molding-profile.schema.json`](https://jopast.io/dtaw/schemas/molding-profile.schema.json) for one profile and [`molding-profiles.schema.json`](https://jopast.io/dtaw/schemas/molding-profiles.schema.json) for a backup. Files the designer saves name their schema in a `$schema` key, so editors that support JSON Schema check them and suggest fields as you type. The schemas are in `schema/`, and in the package as `molding-designer/schema/molding-profile.schema.json` and `molding-designer/schema/molding-profiles.schema.json`.

**Print template.** In the table, Across and Down give both ends of each element, inner end first, measured from 0,0, the corner where the left board edge meets the board face. On a two-sided profile, both sides are measured from that corner, and the center element's left end comes first. Across, Down and the overall width and depth on the sheet are to the nearest 1⁄32″, with ≈ when they aren't exact; on screen, the overall width and depth are to the nearest 1⁄16″.

## Running Locally

Requires Node.js 24 or later. To start it locally:

```bash
npm install
npm run dev
```

Other commands:

- `npm test`: the unit and component tests, which mirror `src/`, and the tests in `tests/schema/` of the JSON Schemas in `schema/`. Test helpers are in `tests/support/`, and those shared between design tools come from [`dtaw-common/testing`](https://github.com/jpstroop/dtaw-common#testing).
- `npm run gates`: formatting, lint, type check, and the tests with coverage.
- `npm run build`: the static site, in `dist/`.
- `npm run build:lib`: the React component, in `lib/`.
- `npm run e2e`: browser smoke tests in Chrome, WebKit and Firefox, and touch tests on an emulated iPad and iPhone (WebKit) and Pixel (Chrome) (run `npx playwright install webkit firefox` once first).

## Deployment in another site

The package also builds a React component, `MoldingDesigner`, into `lib/` (`npm run build:lib`, which runs on install). Install it from GitHub at a release tag, with React 19 and [`dtaw-common`](https://github.com/jpstroop/dtaw-common) alongside; `dtaw-common` saves the profiles, and the page supplies one version of it for all the tools it hosts:

```bash
npm install github:jpstroop/molding_designer#<tag> github:jpstroop/dtaw-common#v0.9.0
```

```tsx
import "dtaw-common/tokens.css";
import "dtaw-common/components.css";
import "molding-designer/style.css";
import { MoldingDesigner } from "molding-designer";

<MoldingDesigner />;
```

The designer's `style.css` holds only its own styles; the page loads the shared colors, fonts and component styles from `dtaw-common`, and puts `THEME_SCRIPT` from `dtaw-common` in an inline script at the start of the page's head so the theme is set before the page draws. The designer's theme switch changes the theme of the whole page.

## Sources

The [Help and About page](https://jopast.io/dtaw/moldings/about/) explains how to use the designer, why some shapes can't be cut, and the sources it draws on, which are also listed in `BIBLIOGRAPHY.md`.

## License

GNU Affero General Public License, `AGPL-3.0-or-later`.
