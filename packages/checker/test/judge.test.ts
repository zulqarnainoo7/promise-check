import { describe, expect, it } from 'vitest';
import { addDays, judge, parseDay, type BotPromise, type PaymentRecord } from '../src/index.js';

const promise = (over: Partial<BotPromise> = {}): BotPromise => ({
  kind: 'refund',
  quote: "I've issued your $48.00 refund.",
  amountCents: 4800,
  percent: null,
  days: 5,
  businessDays: true,
  claimsDone: true,
  ...over,
});

const refund = (amountCents: number, recordedOn = '2026-12-02'): PaymentRecord => ({
  kind: 'refund',
  amountCents,
  code: null,
  recordedOn,
});

const base = { unclear: false, chattedOn: '2026-12-01', today: '2026-12-10' };

describe('judge', () => {
  it('reports a missing refund as broken, with the amount owed', () => {
    const result = judge({ ...base, promise: promise(), records: [] });
    expect(result).toMatchObject({ verdict: 'broken', dueOn: '2026-12-08', owedCents: 4800 });
  });

  it('waits until the deadline has passed', () => {
    const onDueDay = judge({ ...base, today: '2026-12-08', promise: promise(), records: [] });
    const dayAfter = judge({ ...base, today: '2026-12-09', promise: promise(), records: [] });
    expect(onDueDay.verdict).toBe('waiting');
    expect(dayAfter.verdict).toBe('broken');
  });

  it('accepts a matching refund', () => {
    expect(judge({ ...base, promise: promise(), records: [refund(4800)] }).verdict).toBe('kept');
  });

  it('adds up refunds that were sent in parts', () => {
    const records = [refund(1800), refund(3000)];
    expect(judge({ ...base, promise: promise(), records }).verdict).toBe('kept');
  });

  it('finds a refund that is too small', () => {
    const result = judge({ ...base, promise: promise(), records: [refund(2400)] });
    expect(result).toMatchObject({ verdict: 'short', owedCents: 2400 });
  });

  it('finds a refund that was sent twice', () => {
    const result = judge({ ...base, promise: promise(), records: [refund(4800), refund(4800)] });
    expect(result).toMatchObject({ verdict: 'over', overCents: 4800 });
    expect(result.reason).toContain('2 payments');
  });

  it('is exact with cents that break floating-point maths', () => {
    const records = [refund(10), refund(20)];
    expect(judge({ ...base, promise: promise({ amountCents: 30 }), records }).verdict).toBe('kept');
  });

  it('ignores a refund from before the chat', () => {
    const records = [refund(4800, '2026-11-20')];
    expect(judge({ ...base, promise: promise(), records }).verdict).toBe('broken');
  });

  it('says when a kept promise came late', () => {
    const records = [refund(4800, '2026-12-09')];
    const result = judge({ ...base, promise: promise(), records });
    expect(result.verdict).toBe('kept');
    expect(result.reason).toContain('late');
  });

  it('does not count a discount as a refund', () => {
    const records: PaymentRecord[] = [
      { kind: 'discount', amountCents: null, code: 'SORRY', recordedOn: '2026-12-02' },
    ];
    expect(judge({ ...base, promise: promise(), records }).verdict).toBe('broken');
  });

  it('sends discounts to a person when they cannot be checked', () => {
    const result = judge({
      ...base,
      promise: promise({ kind: 'discount', amountCents: null, percent: 15 }),
      records: [],
      canCheckDiscounts: false,
    });
    expect(result.verdict).toBe('unclear');
  });

  it('does not call a part payment short before the deadline', () => {
    const input = { ...base, promise: promise(), records: [refund(2400)] };
    const onDueDay = judge({ ...input, today: '2026-12-08' });
    expect(onDueDay).toMatchObject({ verdict: 'waiting', owedCents: 0 });
    expect(judge({ ...input, today: '2026-12-09' }).verdict).toBe('short');
  });

  it('compares discount amounts when both are known', () => {
    const coupon = (amountCents: number | null): PaymentRecord => ({
      kind: 'discount',
      amountCents,
      code: 'SORRY',
      recordedOn: '2026-12-01',
    });
    const input = { ...base, promise: promise({ kind: 'discount', amountCents: 2000 }) };
    expect(judge({ ...input, records: [coupon(1000)] }).verdict).toBe('short');
    expect(judge({ ...input, records: [coupon(2000)] }).verdict).toBe('kept');
    expect(judge({ ...input, records: [coupon(null)] }).verdict).toBe('kept');
  });

  it('separates "no promise" from "not sure"', () => {
    expect(judge({ ...base, promise: null, records: [] }).verdict).toBe('no_promise');
    expect(judge({ ...base, promise: null, unclear: true, records: [] }).verdict).toBe('unclear');
  });
});

describe('dates', () => {
  it('skips weekends for business days', () => {
    expect(addDays('2026-12-04', 1, true)).toBe('2026-12-07');
    expect(addDays('2026-12-04', 1, false)).toBe('2026-12-05');
  });

  it('crosses a year and a leap day', () => {
    expect(addDays('2026-12-31', 1, false)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1, false)).toBe('2028-02-29');
  });

  it('refuses dates that do not exist', () => {
    expect(() => parseDay('2026-02-30')).toThrow(RangeError);
  });
});
