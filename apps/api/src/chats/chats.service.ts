import { setTimeout as sleep } from 'node:timers/promises';
import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import {
  formatDay,
  judge,
  type BotPromise,
  type Judgement,
  type PaymentRecord,
  type Verdict,
} from '@promise-check/checker';
import { DatabaseService } from '../database/database.service.js';
import { FixableProblem, PAYMENT_SOURCE, type PaymentSource } from '../payments/payment-source.js';
import { QueueService } from '../queue/queue.service.js';
import { ReaderClient, type ChatMessage, type Reading } from '../reader/reader.client.js';
import type { ImportedChat, TryInput } from './chats.schema.js';
import { loadSamples } from './samples.js';

const ATTEMPTS = 3;

export interface CaseView {
  id: string;
  orderNumber: string;
  customer: string;
  chattedOn: string;
  paidCents: number;
  messages: ChatMessage[];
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

export interface TryResult extends Judgement {
  promise: BotPromise | null;
  readBy: string;
  usedBackup: boolean;
  note: string | null;
}

@Injectable()
export class ChatsService implements OnApplicationBootstrap {
  private readonly log = new Logger(ChatsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly queue: QueueService,
    private readonly reader: ReaderClient,
    @Inject(PAYMENT_SOURCE) private readonly payments: PaymentSource,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.start({
      checkChat: (chatId) => this.check(chatId),
      recheckWaiting: () => this.recheckWaiting(),
    });
    // If the app stopped after saving chats but before queueing them, they are picked up here.
    const unfinished = await this.database.query<{ id: string }>(
      `SELECT id FROM chats WHERE state = 'queued'`,
    );
    await this.queue.addChecks(unfinished.map((row) => row.id));
    await this.recheckWaiting();
  }

  async import(
    chats: ImportedChat[],
    isSample = false,
  ): Promise<{ added: number; skipped: number }> {
    const ids = await this.database.transaction(async (client) => {
      if (isSample) await client.query('DELETE FROM chats WHERE is_sample');
      const added: string[] = [];
      for (const chat of chats) {
        // Importing the same file twice must not create the same case twice.
        const { rows } = await client.query<{ id: string }>(
          `INSERT INTO chats (external_id, order_number, customer, payment_id, chatted_on,
                              paid_cents, messages, is_sample)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (external_id) DO NOTHING RETURNING id`,
          [
            chat.id,
            chat.orderNumber,
            chat.customer,
            chat.paymentId,
            chat.chattedOn,
            chat.paidCents,
            JSON.stringify(chat.messages),
            isSample,
          ],
        );
        const id = rows[0]?.id;
        if (!id) continue;
        added.push(id);
        for (const record of chat.records) {
          await client.query(
            `INSERT INTO payment_records (chat_id, kind, amount_cents, code, recorded_on)
             VALUES ($1, $2, $3, $4, $5)`,
            [id, record.kind, record.amountCents, record.code, record.recordedOn],
          );
        }
      }
      return added;
    });
    await this.queue.addChecks(ids);
    return { added: ids.length, skipped: chats.length - ids.length };
  }

  async importSamples(): Promise<{ added: number; skipped: number }> {
    return this.import(await loadSamples(today()), true);
  }

  async clear(): Promise<void> {
    await this.database.query('DELETE FROM chats');
  }

  /** Reads every chat again, for example after switching from rules to Ollama. */
  async recheckAll(): Promise<{ queued: number }> {
    const rows = await this.database.query<{ id: string }>(
      `UPDATE chats SET state = 'queued', problem = NULL RETURNING id`,
    );
    await this.queue.addChecks(rows.map((row) => row.id));
    return { queued: rows.length };
  }

  list(): Promise<CaseView[]> {
    return this.database.query<CaseView>(
      `SELECT c.id, c.order_number AS "orderNumber", c.customer, c.chatted_on AS "chattedOn",
              c.paid_cents AS "paidCents", c.messages, c.state, c.problem,
              k.verdict, k.reason, k.promise, k.records, k.due_on AS "dueOn",
              k.owed_cents AS "owedCents", k.over_cents AS "overCents", k.read_by AS "readBy",
              k.used_backup AS "usedBackup", k.note, k.handled_at AS "handledAt"
         FROM chats c LEFT JOIN cases k ON k.chat_id = c.id
        ORDER BY (k.handled_at IS NOT NULL), (c.state = 'failed') DESC,
                 array_position(
                   ARRAY['broken', 'short', 'over', 'unclear', 'waiting', 'kept', 'no_promise'],
                   k.verdict),
                 k.owed_cents DESC NULLS LAST, c.chatted_on, c.external_id
        LIMIT 5000`,
    );
  }

  async setHandled(chatId: string, handled: boolean): Promise<void> {
    const rows = await this.database.query(
      `UPDATE cases SET handled_at = CASE WHEN $2 THEN now() END WHERE chat_id = $1 RETURNING chat_id`,
      [chatId, handled],
    );
    if (rows.length === 0) throw new NotFoundException('This case does not exist.');
  }

  async tryOne({ messages, refundCents, daysAgo }: TryInput): Promise<TryResult> {
    let reading: Reading;
    try {
      reading = await this.reader.read(messages);
    } catch {
      throw new ServiceUnavailableException(
        'The reader is not running. Start it with npm run dev.',
      );
    }
    const day = new Date();
    day.setUTCDate(day.getUTCDate() - daysAgo);
    const chattedOn = formatDay(day);
    const records: PaymentRecord[] =
      refundCents > 0
        ? [{ kind: 'refund', amountCents: refundCents, code: null, recordedOn: chattedOn }]
        : [];
    return {
      ...judge({ ...reading, records, chattedOn, today: today() }),
      promise: reading.promise,
      readBy: reading.readBy,
      usedBackup: reading.usedBackup,
      note: reading.note,
    };
  }

  private async check(chatId: string): Promise<void> {
    const [chat] = await this.database.query<{
      messages: ChatMessage[];
      paymentId: string | null;
      chattedOn: string;
    }>(
      `SELECT messages, payment_id AS "paymentId", chatted_on AS "chattedOn" FROM chats WHERE id = $1`,
      [chatId],
    );
    // The chat was deleted while its job was waiting.
    if (!chat) return;

    for (let attempt = 1; ; attempt += 1) {
      try {
        const reading = await this.reader.read(chat.messages);
        const records = await this.payments.findRecords({ chatId, paymentId: chat.paymentId });
        await this.save(chatId, reading, records, this.judge(reading, records, chat.chattedOn));
        return;
      } catch (error) {
        if (error instanceof FixableProblem || attempt === ATTEMPTS) {
          await this.markFailed(chatId, error);
          return;
        }
        await sleep(500 * attempt);
      }
    }
  }

  /** The chat has not changed, so only the records and the date are looked at again. */
  private async recheckWaiting(): Promise<void> {
    const rows = await this.database.query<{
      id: string;
      paymentId: string | null;
      chattedOn: string;
      promise: BotPromise;
    }>(
      `SELECT c.id, c.payment_id AS "paymentId", c.chatted_on AS "chattedOn", k.promise
         FROM cases k JOIN chats c ON c.id = k.chat_id WHERE k.verdict = 'waiting'`,
    );
    for (const row of rows) {
      try {
        const records = await this.payments.findRecords({
          chatId: row.id,
          paymentId: row.paymentId,
        });
        const result = this.judge({ promise: row.promise, unclear: false }, records, row.chattedOn);
        await this.database.query(
          `UPDATE cases SET verdict = $2, reason = $3, records = $4, owed_cents = $5,
                            over_cents = $6, checked_at = now() WHERE chat_id = $1`,
          [
            row.id,
            result.verdict,
            result.reason,
            JSON.stringify(records),
            result.owedCents,
            result.overCents,
          ],
        );
      } catch (error) {
        this.log.warn(`Could not recheck ${row.id}: ${String(error)}`);
      }
    }
  }

  private judge(
    reading: Pick<Reading, 'promise' | 'unclear'>,
    records: PaymentRecord[],
    chattedOn: string,
  ): Judgement {
    return judge({
      promise: reading.promise,
      unclear: reading.unclear,
      records,
      chattedOn,
      today: today(),
      canCheckDiscounts: this.payments.hasDiscounts,
    });
  }

  private async save(
    chatId: string,
    reading: Reading,
    records: PaymentRecord[],
    result: Judgement,
  ): Promise<void> {
    await this.database.transaction(async (client) => {
      // Locking the chat avoids an error if it is deleted at this exact moment.
      const { rowCount } = await client.query(
        `UPDATE chats SET state = 'checked', problem = NULL WHERE id = $1`,
        [chatId],
      );
      if (!rowCount) return;
      // "Handled" is cleared only when the verdict changes, because then it is a new problem.
      await client.query(
        `INSERT INTO cases (chat_id, verdict, reason, promise, unclear, records, due_on,
                            owed_cents, over_cents, read_by, used_backup, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (chat_id) DO UPDATE SET
           verdict = excluded.verdict, reason = excluded.reason, promise = excluded.promise,
           unclear = excluded.unclear, records = excluded.records, due_on = excluded.due_on,
           owed_cents = excluded.owed_cents, over_cents = excluded.over_cents,
           read_by = excluded.read_by, used_backup = excluded.used_backup, note = excluded.note,
           handled_at = CASE WHEN cases.verdict = excluded.verdict THEN cases.handled_at END,
           checked_at = now()`,
        [
          chatId,
          result.verdict,
          result.reason,
          reading.promise ? JSON.stringify(reading.promise) : null,
          reading.unclear,
          JSON.stringify(records),
          result.dueOn,
          result.owedCents,
          result.overCents,
          reading.readBy,
          reading.usedBackup,
          reading.note,
        ],
      );
    });
  }

  private async markFailed(chatId: string, error: unknown): Promise<void> {
    this.log.warn(`Could not check ${chatId}: ${String(error)}`);
    const problem =
      error instanceof FixableProblem
        ? error.message
        : 'The reader or the payment service did not answer. Check Setup, then try again.';
    await this.database.query(`UPDATE chats SET state = 'failed', problem = $2 WHERE id = $1`, [
      chatId,
      problem,
    ]);
  }
}

function today(): string {
  return formatDay(new Date());
}
