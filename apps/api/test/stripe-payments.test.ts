import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Stripe } from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StripePayments } from '../dist/payments/stripe-payments.js';

/** The real Stripe library talks to this small server, so no Stripe account is needed. */
let server: Server;
let payments: StripePayments;
let requests: { method: string; url: string }[] = [];
let refunds: object[] = [];

const refund = (over: object = {}) => ({
  id: 're_1',
  object: 'refund',
  amount: 4800,
  currency: 'usd',
  status: 'succeeded',
  created: Date.UTC(2026, 11, 2, 12) / 1000,
  ...over,
});

beforeAll(async () => {
  server = createServer((request, response) => {
    requests.push({ method: request.method!, url: request.url! });
    response.setHeader('content-type', 'application/json');
    response.end(
      JSON.stringify({ object: 'list', data: refunds, has_more: false, url: '/v1/refunds' }),
    );
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  payments = new StripePayments(
    new Stripe('sk_test_fake', { host: '127.0.0.1', port, protocol: 'http', telemetry: false }),
  );
});
beforeEach(() => {
  requests = [];
  refunds = [];
});
afterAll(() => server.close());

describe('StripePayments', () => {
  it('reads refunds for a payment and changes nothing', async () => {
    refunds = [refund()];
    const records = await payments.findRecords({ chatId: '1', paymentId: 'pi_123' });
    expect(records).toEqual([
      { kind: 'refund', amountCents: 4800, code: null, recordedOn: '2026-12-02' },
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.method).toBe('GET');
    expect(requests[0]!.url).toContain('payment_intent=pi_123');
  });

  it('ignores refunds that failed or were canceled', async () => {
    refunds = [refund({ status: 'failed' }), refund({ status: 'canceled' })];
    expect(await payments.findRecords({ chatId: '1', paymentId: 'ch_123' })).toEqual([]);
  });

  it('explains a missing payment ID', async () => {
    await expect(payments.findRecords({ chatId: '1', paymentId: null })).rejects.toThrow(/pi_/);
  });

  it('does not compare different currencies', async () => {
    refunds = [refund({ currency: 'eur' })];
    await expect(payments.findRecords({ chatId: '1', paymentId: 'pi_1' })).rejects.toThrow(
      /US dollars/,
    );
  });
});
