import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { onlyLocal } from './common/only-local.js';
import { loadEnv } from './config/env.js';

async function start(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(env), {
    abortOnError: false,
  });
  app.use(onlyLocal(env.WEB_ORIGIN));
  app.enableCors({ origin: env.WEB_ORIGIN });
  app.useBodyParser('json', { limit: '5mb' });
  app.enableShutdownHooks();
  // There is no login in version 1, so only this computer may connect.
  await app.listen(env.API_PORT, '127.0.0.1');
  new Logger('Promise Check').log(`API ready on http://localhost:${env.API_PORT}`);
}

start().catch((error: unknown) => {
  const { message, code } = error as Error & { code?: string };
  const hint =
    code === 'ECONNREFUSED'
      ? 'PostgreSQL is not running, or DATABASE_URL in .env is wrong.'
      : code === '28P01'
        ? 'The PostgreSQL password in DATABASE_URL is wrong.'
        : code === '3D000'
          ? 'The database does not exist yet. Run: npm run setup'
          : message;
  console.error(`\nPromise Check could not start.\n${hint}\n`);
  process.exit(1);
});
