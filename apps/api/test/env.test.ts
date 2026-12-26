import { describe, expect, it } from 'vitest';
import { readEnv } from '../dist/config/env.js';

const DATABASE_URL = 'postgresql://postgres:secret@localhost:5432/promise_check';

describe('readEnv', () => {
  it('needs only a database', () => {
    expect(readEnv({ DATABASE_URL })).toMatchObject({ PAYMENT_PROVIDER: 'mock', API_PORT: 4000 });
  });

  it('refuses a live Stripe key and does not repeat it in the error', () => {
    const key = 'sk_live_do_not_print_me';
    const read = () =>
      readEnv({ DATABASE_URL, PAYMENT_PROVIDER: 'stripe', STRIPE_SECRET_KEY: key });
    expect(read).toThrow(/sk_test_/);
    expect(read).not.toThrow(new RegExp(key));
  });

  it('names the setting that is wrong', () => {
    expect(() => readEnv({ DATABASE_URL: 'mysql://localhost' })).toThrow(/DATABASE_URL/);
  });
});
