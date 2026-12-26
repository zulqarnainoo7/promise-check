import { readdir, readFile } from 'node:fs/promises';
import { Inject, Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import pg from 'pg';
import { ENV, type Env } from '../config/env.js';

const MIGRATIONS = new URL('../../migrations/', import.meta.url);
/** Any fixed number works. It only has to be the same in every copy of the app. */
const MIGRATION_LOCK = 727_001;

// By default pg turns a DATE into a local-time Date object, which can move it by a day.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

@Injectable()
export class DatabaseService implements OnModuleInit, OnApplicationShutdown {
  private readonly pool: pg.Pool;

  constructor(@Inject(ENV) env: Env) {
    this.pool = new pg.Pool({ connectionString: env.DATABASE_URL });
    // Without a listener, a dropped idle connection would stop the whole app.
    this.pool.on('error', (error) => console.error('Database connection lost:', error.message));
  }

  async onModuleInit(): Promise<void> {
    await this.migrate();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }

  async query<Row extends pg.QueryResultRow>(sql: string, values: unknown[] = []): Promise<Row[]> {
    return (await this.pool.query<Row>(sql, values)).rows;
  }

  async transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private async migrate(): Promise<void> {
    await this.transaction(async (client) => {
      // Two copies starting together must not both create the tables.
      await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK]);
      await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)');
      const { rows } = await client.query<{ name: string }>('SELECT name FROM migrations');
      const done = new Set(rows.map((row) => row.name));
      const files = (await readdir(MIGRATIONS)).filter((name) => name.endsWith('.sql')).sort();

      for (const name of files) {
        if (done.has(name)) continue;
        await client.query(await readFile(new URL(name, MIGRATIONS), 'utf8'));
        await client.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
      }
    });
  }
}
