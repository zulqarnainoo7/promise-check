export type PromiseKind = 'refund' | 'discount';

/** What the bot told the customer. Money is always in cents, never in floating-point dollars. */
export interface BotPromise {
  kind: PromiseKind;
  quote: string;
  amountCents: number | null;
  percent: number | null;
  days: number | null;
  businessDays: boolean;
  /** True for "I have refunded you", false for "I will refund you". */
  claimsDone: boolean;
}

/** What the shop really did. */
export interface PaymentRecord {
  kind: PromiseKind;
  amountCents: number | null;
  code: string | null;
  /** YYYY-MM-DD */
  recordedOn: string;
}

export type Verdict = 'broken' | 'short' | 'over' | 'unclear' | 'waiting' | 'kept' | 'no_promise';

export interface Judgement {
  verdict: Verdict;
  reason: string;
  dueOn: string | null;
  owedCents: number;
  overCents: number;
}
