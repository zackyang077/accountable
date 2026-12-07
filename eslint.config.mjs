import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["frontend/dist/", "frontend/coverage/"]),
  {
    files: ["frontend/**/*.{js,jsx,ts,tsx}"],
    extends: [js.configs.recommended, reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    rules: { complexity: ["error", 15] },
  },
  {
    files: ["frontend/**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
  },
]);
