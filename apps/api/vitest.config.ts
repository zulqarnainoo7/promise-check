import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** "npm run setup" creates a second database for the tests, named like the first plus "_test". */
function testDatabase(): string | undefined {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const file = fileURLToPath(new URL('../../.env', import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);
  if (!process.env.DATABASE_URL) return undefined;
  const url = new URL(process.env.DATABASE_URL);
  url.pathname += '_test';
  return url.href;
}

const database = testDatabase();

// Tests run against the compiled code, so they cover exactly what is deployed.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    testTimeout: 30_000,
    env: database ? { TEST_DATABASE_URL: database } : {},
  },
});
