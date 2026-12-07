import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  { ignores: ["**/node_modules/**", "**/dist/**"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["api/**/*.{ts,mts,cts,js,mjs,cjs}", "web/**/*.{ts,tsx,js,mjs}"],
    languageOptions: { globals: { ...globals.node } },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { vars: "all", args: "after-used", argsIgnorePattern: "^_", caughtErrors: "all", ignoreRestSiblings: false }],
      "@typescript-eslint/no-explicit-any": ["error", { fixToUnknown: false, ignoreRestArgs: false }],
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": true, "ts-check": false }],
      "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
    },
  },
  { files: ["web/src/**/*.{ts,tsx,js,jsx,mjs,cjs}"], languageOptions: { globals: { ...globals.browser } } },
];
