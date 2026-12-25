import { readdirSync } from "node:fs";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PHONE_SCREEN } from "dtaw-common";

const SPACING =
  /^((scroll-)?(padding|margin)(-[a-z-]+)?|((row|column)-)?gap|inset(-[a-z-]+)?|top|right|bottom|left)$/;
const TYPE_SIZE = /^font(-size)?$/;

interface Declaration {
  readonly name: string;
  readonly value: string;
}

function read(path: string): string {
  return readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
}

function declarationsIn(css: string): ReadonlyArray<Declaration> {
  return Array.from(css.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g), (match) => ({
    name: match[1] ?? "",
    value: match[2] ?? "",
  }));
}

function pixelSizesIn(value: string): ReadonlyArray<number> {
  return Array.from(value.matchAll(/(\d*\.?\d+)px\b/g), (match) => Number(match[1]));
}

const SRC = join(import.meta.dirname, "../../src");
const CSS = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".css"))
  .map((path) => read(join(SRC, path)))
  .join("\n");
const DECLARATIONS = declarationsIn(CSS);
const TOKENS = declarationsIn(
  read(createRequire(import.meta.url).resolve("dtaw-common/tokens.css")),
);

function tokenSizes(prefix: string): ReadonlySet<number> {
  return new Set(
    TOKENS.filter(({ name }) => name.startsWith(prefix)).flatMap(({ value }) =>
      pixelSizesIn(value),
    ),
  );
}

/** The declarations of `property`, and of the custom properties their values use. */
function declarationsOf(property: RegExp): ReadonlyArray<Declaration> {
  const direct = DECLARATIONS.filter(({ name }) => property.test(name));
  const used = new Set(
    direct.flatMap(({ value }) => Array.from(value.matchAll(/var\((--[\w-]+)/g), (m) => m[1])),
  );
  return [...direct, ...DECLARATIONS.filter(({ name }) => used.has(name))];
}

describe("the stylesheets", () => {
  it.each([
    { sizes: "space", property: SPACING, prefix: "--space-" },
    { sizes: "type size", property: TYPE_SIZE, prefix: "--text-" },
  ])("take every $sizes that has a shared token from it", ({ property, prefix }) => {
    const named = tokenSizes(prefix);
    const declarations = declarationsOf(property);
    expect(named.size).toBeGreaterThan(0);
    expect(declarations.some(({ value }) => value.includes(`var(${prefix}`))).toBe(true);
    expect(
      declarations.filter(({ value }) => pixelSizesIn(value).some((size) => named.has(size))),
    ).toEqual([]);
  });

  it("change with the window only at the phone's width", () => {
    const sizes = Array.from(CSS.matchAll(/@media\s([^{]+)\{/g), (match) => match[1] ?? "").flatMap(
      (query) => query.match(/\([^()]*\d[^()]*\)/g) ?? [],
    );
    expect(new Set(sizes)).toEqual(
      new Set([
        PHONE_SCREEN,
        PHONE_SCREEN.replace("max-width:", "width >"),
        PHONE_SCREEN.replace("max-width", "max-height"),
      ]),
    );
  });
});
