import type { BotPromise, Judgement, PaymentRecord, Verdict } from '@promise-check/checker';

export interface Message {
  from: 'customer' | 'bot';
  text: string;
}

export interface CaseItem {
  id: string;
  orderNumber: string;
  customer: string;
  chattedOn: string;
  paidCents: number;
  messages: Message[];
  state: 'queued' | 'checked' | 'failed';
  problem: string | null;
  verdict: Verdict | null;
  reason: string | null;
  promise: BotPromise | null;
  records: PaymentRecord[] | null;
  dueOn: string | null;
  owedCents: number | null;
  overCents: number | null;
  readBy: string | null;
  usedBackup: boolean | null;
  note: string | null;
  handledAt: string | null;
}

export interface TryInput {
  messages: Message[];
  refundCents: number;
  daysAgo: number;
}

export interface TryResult extends Judgement {
  promise: BotPromise | null;
  readBy: string;
  usedBackup: boolean;
  note: string | null;
}

export interface Status {
  reader: { provider: string | null; ready: boolean; message: string };
  payments: { provider: string; message: string };
}
