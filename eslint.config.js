import js from "@eslint/js";
import importX from "eslint-plugin-import-x";
import globals from "globals";

export default [
  { ignores: ["dist/", "dist-single/", "pictures/", "public/", "test-results/", "playwright-report/"] },
  js.configs.recommended,
  {
    plugins: { "import-x": importX },
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: globals.browser },
    rules: {
      "import-x/named": "error",
      "import-x/no-duplicates": "error",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-unused-vars": [
        "error",
        { args: "none", caughtErrors: "none", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    files: ["*.config.js", "scripts/**", "tests/**"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    // what a test finds in the page: see tests/e2e/support/game.js and tests/support/scenery.js
    files: ["tests/**", "scripts/dev/**"],
    rules: { "no-unused-vars": "off" }, // many tests measure more than they check
    languageOptions: {
      globals: Object.fromEntries(
        "G VIEW MS UIX GRAPHICS STEP FRAME sim tp near FRIEND MISSING CENSUS ROADSHARE LOOK WILD calm"
          .split(" ")
          .map((name) => [name, "readonly"]),
      ),
    },
  },
];
