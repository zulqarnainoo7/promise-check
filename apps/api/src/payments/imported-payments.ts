import type { PaymentRecord } from '@promise-check/checker';
import type { DatabaseService } from '../database/database.service.js';
import type { PaymentQuestion, PaymentSource } from './payment-source.js';

/** Reads the refunds and discounts that were imported together with the chats. */
export class ImportedPayments implements PaymentSource {
  readonly name = 'mock';
  readonly description =
    'Using the records imported with each chat. No payment account is connected.';
  readonly hasDiscounts = true;

  constructor(private readonly database: DatabaseService) {}

  findRecords({ chatId }: PaymentQuestion): Promise<PaymentRecord[]> {
    return this.database.query<PaymentRecord>(
      `SELECT kind, amount_cents AS "amountCents", code, recorded_on AS "recordedOn"
         FROM payment_records WHERE chat_id = $1 ORDER BY recorded_on, id`,
      [chatId],
    );
  }
}
