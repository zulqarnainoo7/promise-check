import type { PaymentRecord } from '@promise-check/checker';

export interface PaymentQuestion {
  chatId: string;
  paymentId: string | null;
}

/** Add a new payment service by writing one class with this shape. */
export interface PaymentSource {
  readonly name: 'mock' | 'stripe';
  readonly description: string;
  readonly hasDiscounts: boolean;
  findRecords(question: PaymentQuestion): Promise<PaymentRecord[]>;
}

export const PAYMENT_SOURCE = Symbol('PAYMENT_SOURCE');

/** A problem the person can fix. Trying again will not help. */
export class FixableProblem extends Error {}
