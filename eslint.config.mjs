import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const forWeb = (configs) =>
  configs.map((config) => ({ ...config, files: ['apps/web/**/*.{ts,tsx}'] }));

export default defineConfig([
  globalIgnores([
    '**/dist/',
    '**/.next/',
    '**/out/',
    '**/next-env.d.ts',
    'apps/reader/',
    '**/test-results/',
    '**/playwright-report/',
  ]),
  tseslint.configs.recommended,
  ...forWeb([...nextVitals, ...nextTypescript]),
  { settings: { next: { rootDir: 'apps/web' } } },
]);
