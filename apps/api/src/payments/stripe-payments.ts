import type { PaymentRecord } from '@promise-check/checker';
import type { Stripe } from 'stripe';
import { FixableProblem, type PaymentQuestion, type PaymentSource } from './payment-source.js';

/** Reads refunds from a Stripe test account. It never creates or changes anything. */
export class StripePayments implements PaymentSource {
  readonly name = 'stripe';
  readonly description = 'Reading refunds from your Stripe test account.';
  readonly hasDiscounts = false;

  constructor(private readonly stripe: Stripe) {}

  async findRecords({ paymentId }: PaymentQuestion): Promise<PaymentRecord[]> {
    if (!paymentId || !/^(pi|ch)_/.test(paymentId)) {
      throw new FixableProblem('This chat needs a Stripe payment ID that starts with pi_ or ch_.');
    }
    const filter = paymentId.startsWith('pi_')
      ? { payment_intent: paymentId }
      : { charge: paymentId };

    const records: PaymentRecord[] = [];
    for await (const refund of this.stripe.refunds.list({ ...filter, limit: 100 })) {
      // A failed or canceled refund never reached the customer.
      if (refund.status === 'failed' || refund.status === 'canceled') continue;
      if (refund.currency !== 'usd') {
        throw new FixableProblem('Only payments in US dollars can be checked for now.');
      }
      records.push({
        kind: 'refund',
        amountCents: refund.amount,
        code: null,
        recordedOn: new Date(refund.created * 1000).toISOString().slice(0, 10),
      });
    }
    return records;
  }
}
