/**
 * Purpose: The rules for `pnpm lint`, which points out likely mistakes in the code.
 * How it works: It combines the recommended rules for JavaScript, TypeScript and React with Sonar's
 * own rules, so most of what SonarQube would find already shows up here.
 */
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import sonarjs from 'eslint-plugin-sonarjs'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // Folders full of generated files.
  globalIgnores(['dist', 'zap-reports', 'playwright/report', 'playwright/results']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      sonarjs.configs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
      // Some of Sonar's rules need to know the types.
      parserOptions: { projectService: true },
    },
  },
  {
    files: ['scripts/*.mjs'],
    extends: [js.configs.recommended, sonarjs.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
])
