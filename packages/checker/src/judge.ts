import { addDays, readableDay } from './dates.js';
import type { BotPromise, Judgement, PaymentRecord } from './types.js';

/** Used when the bot gives no deadline. */
const DEFAULT_DAYS = { claimsDone: 1, willDo: 5 };

export interface JudgeInput {
  promise: BotPromise | null;
  /** The reader saw something about money but could not pin it down. */
  unclear: boolean;
  records: PaymentRecord[];
  chattedOn: string;
  today: string;
  /** False when the payment source has no discount data, for example Stripe refunds. */
  canCheckDiscounts?: boolean;
}

export function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Compares a promise with the records. This is plain code on purpose:
 * a language model may read a chat, but it never decides whether money is owed.
 */
export function judge(input: JudgeInput): Judgement {
  const { promise, records, chattedOn, today } = input;
  const result = (
    verdict: Judgement['verdict'],
    reason: string,
    extra: Partial<Judgement> = {},
  ): Judgement => ({ verdict, reason, dueOn: null, owedCents: 0, overCents: 0, ...extra });

  if (!promise) {
    return input.unclear
      ? result(
          'unclear',
          'The bot hinted at money without a clear promise. A person should read this.',
        )
      : result('no_promise', 'The bot did not promise any money.');
  }

  if (promise.kind === 'discount' && input.canCheckDiscounts === false) {
    return result(
      'unclear',
      'This payment source has no discount records, so a person should check.',
    );
  }

  const days = promise.days ?? (promise.claimsDone ? DEFAULT_DAYS.claimsDone : DEFAULT_DAYS.willDo);
  const dueOn = addDays(chattedOn, days, promise.days === null || promise.businessDays);
  const isLate = today > dueOn;

  // A refund from before the chat belongs to an older problem, so it cannot keep this promise.
  const matching = records.filter((r) => r.kind === promise.kind && r.recordedOn >= chattedOn);

  if (matching.length === 0) {
    const missing = promise.kind === 'refund' ? 'refund was sent' : 'discount was created';
    return isLate
      ? result('broken', `No ${missing} by ${readableDay(dueOn)}.`, {
          dueOn,
          owedCents: promise.amountCents ?? 0,
        })
      : result('waiting', `No ${missing} yet. It is due by ${readableDay(dueOn)}.`, { dueOn });
  }

  const firstRecord = matching.map((r) => r.recordedOn).sort()[0]!;
  const lateNote = firstRecord > dueOn ? ` It came late, on ${readableDay(firstRecord)}.` : '';

  const amounts = matching.map((r) => r.amountCents);
  const sentCents = amounts.reduce<number>((sum, cents) => sum + (cents ?? 0), 0);

  // Many discount records hold only a code, so there is no amount to compare.
  if (promise.kind === 'discount' && (promise.amountCents === null || amounts.includes(null))) {
    return result('kept', `The discount exists.${lateNote}`, { dueOn });
  }

  if (promise.amountCents === null) {
    const reason = `${dollars(sentCents)} was refunded. The bot named no amount.${lateNote}`;
    return result('kept', reason, { dueOn });
  }

  const difference = sentCents - promise.amountCents;

  if (difference < 0) {
    const sent = `Only ${dollars(sentCents)} of ${dollars(promise.amountCents)} was sent`;
    return isLate
      ? result('short', `${sent}.`, { dueOn, owedCents: -difference })
      : result('waiting', `${sent} so far. The rest is due by ${readableDay(dueOn)}.`, { dueOn });
  }

  if (difference > 0) {
    const how = matching.length > 1 ? `in ${matching.length} payments` : 'in one payment';
    return result('over', `${dollars(difference)} too much was sent ${how}.`, {
      dueOn,
      overCents: difference,
    });
  }

  return result('kept', `The amount and the record match.${lateNote}`, { dueOn });
}
