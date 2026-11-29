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
- `npm run e2e`: browser smoke tests in Chrome, WebKit and Firefox (run `npx playwright install webkit firefox` once first).

## Sources

`BIBLIOGRAPHY.md` lists the sources, which the app also shows. `reference/` holds an earlier prototype that the tests compare against; `node reference/run-reference.cjs` runs it against the test cases.

## License

GNU Affero General Public License, `AGPL-3.0-or-later`.
