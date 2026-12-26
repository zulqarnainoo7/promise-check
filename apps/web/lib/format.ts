import { readableDay, type PaymentRecord, type Verdict } from '@promise-check/checker';

/** Most serious first. The same order is used in the squares and in the list. */
export const VERDICTS: Verdict[] = [
  'broken',
  'short',
  'over',
  'unclear',
  'waiting',
  'kept',
  'no_promise',
];

export const VERDICT_NAMES: Record<Verdict, string> = {
  broken: 'Broken',
  short: 'Paid too little',
  over: 'Paid too much',
  unclear: 'Unclear',
  waiting: 'Still waiting',
  kept: 'Kept',
  no_promise: 'No promise',
};

export const NEEDS_ACTION: Verdict[] = ['broken', 'short', 'over'];

const cssName = (verdict: Verdict) => (verdict === 'no_promise' ? 'none' : verdict);
export const fillColor = (verdict: Verdict) => `var(--${cssName(verdict)})`;
export const textColor = (verdict: Verdict) => `var(--${cssName(verdict)}-text)`;

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (cents: number) => usd.format(cents / 100);

export function describeRecord({ kind, amountCents, code, recordedOn }: PaymentRecord): string {
  const what = kind === 'refund' ? 'Refund' : 'Discount';
  const amount = amountCents === null ? '' : ` ${money(amountCents)}`;
  return `${what}${amount}${code ? ` (${code})` : ''} on ${readableDay(recordedOn)}`;
}
