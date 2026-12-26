import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const rootEnv = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const isDemo = process.env.NEXT_PUBLIC_DEMO === 'true';

const config: NextConfig = {
  // The online demo is plain files on GitHub Pages, so it cannot have a server.
  ...(isDemo && { output: 'export', basePath: process.env.PAGES_BASE_PATH ?? '' }),
  // Only the port is copied. Secret keys from .env must never reach the browser.
  env: { NEXT_PUBLIC_API_URL: `http://127.0.0.1:${process.env.API_PORT || 4000}` },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
