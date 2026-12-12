import { existsSync } from "node:fs";
import { readFileSync } from "node:fs";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const PUBLIC = join(ROOT, "public");

const ICONS = [
  "apple-touch-icon.png",
  "favicon-16.png",
  "favicon-32.png",
  "favicon-48.png",
  "favicon.ico",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "mark-mono.svg",
  "mark.svg",
];

interface HeadLink {
  readonly rel: string;
  readonly href: string;
  readonly type: string | undefined;
}

function attribute(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

function headLinks(): ReadonlyArray<HeadLink> {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  return [...html.matchAll(/<link\b[^>]*>/g)].flatMap(([tag]) => {
    const rel = attribute(tag, "rel");
    const href = attribute(tag, "href");
    return rel === undefined || href === undefined
      ? []
      : [{ rel, href, type: attribute(tag, "type") }];
  });
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function packageField(name: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  if (!isRecord(parsed)) {
    throw new Error("package.json is not an object");
  }
  return parsed[name];
}

function exportsMap(): Readonly<Record<string, unknown>> {
  const exported = packageField("exports");
  if (!isRecord(exported)) {
    throw new Error("package.json has no exports map");
  }
  return exported;
}

function shippedFolders(): ReadonlyArray<string> {
  const files = packageField("files");
  if (!Array.isArray(files) || !files.every((entry) => typeof entry === "string")) {
    throw new Error("package.json has no files list");
  }
  return files;
}

describe("the mark and icons", () => {
  it("are the files in public/, with no other favicon", () => {
    expect(readdirSync(PUBLIC).sort()).toEqual(ICONS);
  });

  it("are linked from the page's head, the SVG favicon from the mark", () => {
    const icons = headLinks().filter(({ rel }) => rel === "icon" || rel === "apple-touch-icon");
    expect(icons).toEqual([
      { rel: "icon", href: "./favicon.ico", type: undefined },
      { rel: "icon", href: "./mark.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "./apple-touch-icon.png", type: undefined },
    ]);
    for (const { href } of icons) {
      expect(existsSync(join(PUBLIC, href))).toBe(true);
    }
  });

  it("are each exported by name from the package", () => {
    const exported = exportsMap();
    for (const icon of ICONS) {
      expect(exported[`./${icon}`]).toBe(`./public/${icon}`);
    }
  });

  it("ship in the package", () => {
    expect(shippedFolders()).toContain("public");
  });
});
