# Molding Profile Designer

A browser tool for designing wooden molding profiles. Build a profile from thirteen elements, such as fillets, beads, coves and ogees, arrange and resize them on a 1⁄16″ grid, and the designer names and codes the result using John Whelan's systematic naming from *The Wooden Plane* (1993).

## What it does

- Designs a profile on one edge of a board, or on both edges, mirrored or different, with an element on the center line between them.
- Names and codes every profile, and starts a design from a code such as `QOB`.
- Prints a full-size template, with a mirror image for the other end of the board.
- Saves and opens profiles as JSON, and keeps the current profile in the browser between visits.
- Undo and redo.

Measurements are in inches.

## Running it

It needs Node.js. To start it locally:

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

## Using it in another site

The package also builds a React component, `MoldingDesigner`, into `lib/` (`npm run build:lib`, which runs on install). Install it from GitHub at a release tag, with React 19 alongside:

```bash
npm install github:jpstroop/molding_designer#<tag>
```

```tsx
import "molding-designer/style.css";
import { MoldingDesigner } from "molding-designer";

<MoldingDesigner />;
```

Its styles and its light and dark themes are scoped to its own container.

## Sources

`BIBLIOGRAPHY.md` lists the sources, which the app also shows.

## License

GNU Affero General Public License, `AGPL-3.0-or-later`.
