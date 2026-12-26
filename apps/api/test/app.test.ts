import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../dist/app.module.js';
import type { CaseView } from '../dist/chats/chats.service.js';
import { readEnv } from '../dist/config/env.js';

const DATABASE_URL = process.env.TEST_DATABASE_URL;

interface Sample {
  id: string;
  orderNumber: string;
  expectedVerdict: string;
  messages: { from: string; text: string }[];
  label: {
    kind: string | null;
    amountCents: number | null;
    percent: number | null;
    unclear: boolean;
  };
}
const samples = JSON.parse(
  readFileSync(new URL('../../../samples/chats.json', import.meta.url), 'utf8'),
) as Sample[];

/** Stands in for the Python reader and always gives the labeled answer, so only the API is tested. */
function perfectReader(): Server {
  return createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += String(chunk);
    response.setHeader('content-type', 'application/json');
    if (request.url === '/health') {
      response.end(JSON.stringify({ provider: 'rules', ready: true, message: 'ok' }));
      return;
    }
    const { messages } = JSON.parse(body) as { messages: { from: string; text: string }[] };
    const text = messages.find((m) => m.from === 'bot')?.text ?? '';
    const label = samples.find((s) => s.messages.some((m) => m.text === text))?.label;
    if (!label) {
      response.statusCode = 500;
      response.end('{}');
      return;
    }
    const promise = label.kind && {
      kind: label.kind,
      quote: text,
      amountCents: label.amountCents,
      percent: label.percent,
      days: null,
      businessDays: false,
      claimsDone: false,
    };
    response.end(
      JSON.stringify({
        promise,
        unclear: label.unclear,
        readBy: 'rules',
        usedBackup: false,
        note: null,
      }),
    );
  });
}

describe.skipIf(!DATABASE_URL)('the API with a real database', () => {
  let app: INestApplication;
  let reader: Server;
  let url: string;

  const call = (path: string, method = 'GET', body?: unknown) =>
    fetch(url + path, {
      method,
      headers: { 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const cases = async () => (await (await call('/cases')).json()) as CaseView[];
  const finished = async () => {
    for (let i = 0; i < 200; i += 1) {
      const all = await cases();
      if (all.every((c) => c.state !== 'queued')) return all;
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error('The queue did not finish in time.');
  };
  const chat = (over: object = {}) => ({
    id: 'mine-1',
    orderNumber: '1',
    customer: 'Test',
    chattedOn: '2026-01-05',
    paidCents: 4800,
    messages: samples[0]!.messages,
    ...over,
  });

  beforeAll(async () => {
    const client = new pg.Client({ connectionString: DATABASE_URL });
    await client.connect();
    // This wipes the database, so refuse anything that does not look like a test database.
    const { rows } = await client.query<{ name: string }>('SELECT current_database() AS name');
    if (!rows[0]!.name.includes('test')) throw new Error('TEST_DATABASE_URL must contain "test".');
    await client.query('DROP SCHEMA IF EXISTS pgboss CASCADE');
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');
    await client.end();

    reader = perfectReader();
    await new Promise<void>((done) => reader.listen(0, '127.0.0.1', done));
    const READER_URL = `http://127.0.0.1:${(reader.address() as AddressInfo).port}`;
    app = await NestFactory.create(AppModule.with(readEnv({ DATABASE_URL, READER_URL })), {
      logger: false,
    });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  afterAll(async () => {
    await app?.close();
    reader?.close();
  });

  it('gives all 100 sample chats the expected verdict', async () => {
    await call('/chats/samples', 'POST');
    const all = await finished();
    const actual = Object.fromEntries(all.map((c) => [c.orderNumber, c.verdict]));
    const expected = Object.fromEntries(samples.map((s) => [s.orderNumber, s.expectedVerdict]));
    expect(actual).toEqual(expected);
  });

  it('puts the most serious case first', async () => {
    expect((await cases())[0]!.verdict).toBe('broken');
  });

  it('remembers handled cases, also after checking again', async () => {
    const first = (await cases())[0]!;
    expect((await call(`/cases/${first.id}`, 'PATCH', { handled: true })).status).toBe(204);
    await call('/chats/recheck', 'POST');
    const after = (await finished()).find((c) => c.id === first.id)!;
    expect(after.handledAt).not.toBeNull();
  });

  it('does not import the same chat twice', async () => {
    const body = { chats: [chat()] };
    expect(await (await call('/chats/import', 'POST', body)).json()).toEqual({
      added: 1,
      skipped: 0,
    });
    expect(await (await call('/chats/import', 'POST', body)).json()).toEqual({
      added: 0,
      skipped: 1,
    });
  });

  it('says which part of an import is wrong', async () => {
    const body = { chats: [chat({ id: 'mine-2', chattedOn: '2026-02-30' })] };
    const response = await call('/chats/import', 'POST', body);
    expect(response.status).toBe(400);
    expect(((await response.json()) as { message: string }).message).toContain('chats.0.chattedOn');
  });

  it('marks a chat as failed when the reader keeps failing', async () => {
    const messages = [{ from: 'bot', text: 'This text makes the test reader fail.' }];
    await call('/chats/import', 'POST', {
      chats: [chat({ id: 'mine-3', orderNumber: 'F', messages })],
    });
    const failed = (await finished()).find((c) => c.orderNumber === 'F')!;
    expect(failed).toMatchObject({ state: 'failed', verdict: null });
    expect(failed.problem).toContain('try again');
  });

  it('tries one chat without saving it', async () => {
    const before = (await cases()).length;
    const body = { messages: samples[0]!.messages, refundCents: 2400, daysAgo: 20 };
    const result = await (await call('/try', 'POST', body)).json();
    expect(result).toMatchObject({ verdict: 'short', owedCents: 2400 });
    expect(await cases()).toHaveLength(before);
  });

  it('answers 404 and 400 for bad case IDs', async () => {
    const missing = '/cases/00000000-0000-4000-8000-000000000000';
    expect((await call(missing, 'PATCH', { handled: true })).status).toBe(404);
    expect((await call('/cases/nope', 'PATCH', { handled: true })).status).toBe(400);
  });

  it('deletes everything', async () => {
    await call('/chats', 'DELETE');
    expect(await cases()).toEqual([]);
  });
});
