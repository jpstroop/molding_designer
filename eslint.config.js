import eslint from "@eslint/js";
import { configs } from "typescript-eslint";
import { defineConfig } from "eslint/config";
import { configs as reactHooks } from "eslint-plugin-react-hooks";
import { jsdoc } from "eslint-plugin-jsdoc";
import tsdoc from "eslint-plugin-tsdoc";

const importRules = [
  {
    selector: "ImportDeclaration[specifiers.length>1]",
    message: "One name per import statement.",
  },
  {
    selector: "ImportNamespaceSpecifier",
    message: "Use named imports, not import * as.",
  },
];

const noDefaultImport = {
  selector: "ImportDeclaration:not([source.value=/\\.json$/]) > ImportDefaultSpecifier",
  message: "Use named imports, not default imports.",
};

const errorClassesOnly = {
  selector: ":matches(ClassDeclaration, ClassExpression):not([superClass.name=/Error$/])",
  message: "Use plain objects and functions; classes are for errors.",
};

export default defineConfig(
  {
    ignores: [
      "dist",
      "lib",
      "coverage",
      "node_modules",
      "test-results",
      "playwright-report",
      ".*/",
    ],
  },
  eslint.configs.recommended,
  configs.strictTypeChecked,
  reactHooks.flat["recommended-latest"],
  {
    linterOptions: { noInlineConfig: true },
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.json", "./tsconfig.test.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      curly: ["error", "multi-line"],
      "no-inline-comments": "error",
      "no-warning-comments": "error",
      "react-hooks/exhaustive-deps": "error",
      "react-hooks/incompatible-library": "error",
      "react-hooks/unsupported-syntax": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true },
      ],
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/explicit-function-return-type": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/no-shadow": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { allowDefaultCaseForExhaustiveSwitch: false, requireDefaultForNonUnion: true },
      ],
      "no-restricted-syntax": ["error", ...importRules, noDefaultImport],
    },
  },
  {
    name: "config files importing packages that only have a default export",
    files: ["*.config.{js,ts}"],
    rules: { "no-restricted-syntax": ["error", ...importRules] },
  },
  jsdoc({
    name: "TSDoc on exported names",
    files: ["src/**/*.{ts,tsx}", "tests/**/*.{ts,tsx}"],
    plugins: { tsdoc },
    rules: {
      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: true,
          enableFixer: false,
          require: { ClassDeclaration: true, FunctionDeclaration: true },
          contexts: [
            "ExportNamedDeclaration > VariableDeclaration",
            "TSEnumDeclaration",
            "TSInterfaceDeclaration",
            "TSTypeAliasDeclaration",
          ],
        },
      ],
      "tsdoc/syntax": "error",
    },
  }),
  {
    name: "source modules",
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
      "no-restricted-syntax": ["error", ...importRules, noDefaultImport, errorClassesOnly],
    },
  },
  {
    name: "pure core",
    files: ["src/core/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react/*",
                "react-*",
                "react-dom/*",
                "three",
                "three/*",
                "dtaw-storage",
                "**/ui/**",
              ],
              message: "The core stays free of the UI, React, three.js and storage.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "a drag ref passed as a prop and written, until it moves to a context",
    files: [
      "src/ui/drawing/ProfileDrawing.tsx",
      "src/ui/sequence/CenterCard.tsx",
      "src/ui/sequence/SideList.tsx",
    ],
    rules: { "react-hooks/immutability": "off" },
  },
  {
    name: "a ref read while rendering, until the pointer gesture moves to a reducer",
    files: ["src/ui/drawing/ProfileDrawing.tsx"],
    rules: { "react-hooks/refs": "off" },
  },
  {
    name: "long modules, until they are split",
    files: [
      "src/core/naming/whelan.ts",
      "src/ui/drawing/ProfileDrawing.tsx",
      "src/ui/export/PrintTemplate.tsx",
      "src/ui/sequence/ElementCard.tsx",
    ],
    rules: { "max-lines": "off" },
  },
  {
    name: "long functions, until they are split",
    files: [
      "src/core/naming/whelan.ts",
      "src/ui/App.tsx",
      "src/ui/drawing/ProfileDrawing.tsx",
      "src/ui/export/PrintTemplate.tsx",
      "src/ui/sequence/CenterCard.tsx",
      "src/ui/sequence/ElementCard.tsx",
      "src/ui/sequence/SideList.tsx",
    ],
    rules: { "max-lines-per-function": "off" },
  },
  {
    name: "type assertions, until they are replaced by real types",
    files: [
      "src/core/geometry/build.ts",
      "src/core/naming/fromCode.ts",
      "src/core/naming/quirkedBead.ts",
      "src/core/naming/twoSided.ts",
      "src/core/naming/whelan.ts",
      "src/core/schema/document.ts",
      "src/core/schema/fields.ts",
      "src/ui/drawing/ProfileDrawing.tsx",
      "src/ui/drawing/elementEnds.ts",
      "src/ui/sequence/CenterCard.tsx",
      "tests/core/fixtures.ts",
      "tests/core/geometry/build.test.ts",
      "tests/core/geometry/elements.test.ts",
      "tests/core/geometry/primitives.test.ts",
      "tests/core/geometry/svgPath.test.ts",
      "tests/core/sequence.test.ts",
      "tests/ui/App.test.tsx",
      "tests/ui/drawing/Board.test.tsx",
      "tests/ui/drawing/DrawingBar.test.tsx",
      "tests/ui/drawing/ElementPath.test.tsx",
      "tests/ui/drawing/Handles.test.tsx",
      "tests/ui/drawing/ProfileDrawing.test.tsx",
      "tests/ui/palette/Palette.test.tsx",
      "tests/ui/sequence/ElementCard.test.tsx",
      "tests/ui/sequence/SequencePanel.test.tsx",
      "tests/ui/sequence/SideList.test.tsx",
    ],
    rules: { "@typescript-eslint/consistent-type-assertions": "off" },
  },
);
