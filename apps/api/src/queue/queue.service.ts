import { Inject, Injectable, Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import { ENV, type Env } from '../config/env.js';

const CHECK = 'check-chat';
const RECHECK = 'recheck-waiting';
const BATCH = 25;

/** Uses pg-boss, which keeps jobs in the same PostgreSQL database, so no Redis is needed. */
@Injectable()
export class QueueService implements BeforeApplicationShutdown {
  private readonly log = new Logger(QueueService.name);
  private readonly boss: PgBoss;

  constructor(@Inject(ENV) env: Env) {
    this.boss = new PgBoss(env.DATABASE_URL);
    this.boss.on('error', (error) => this.log.error(error.message));
  }

  async start(handlers: {
    checkChat: (chatId: string) => Promise<void>;
    recheckWaiting: () => Promise<unknown>;
  }): Promise<void> {
    await this.boss.start();
    // A slow local model may need minutes for one batch.
    await this.boss.createQueue(CHECK, { expireInSeconds: 3600 });
    await this.boss.createQueue(RECHECK);

    await this.boss.work<{ chatId: string }>(
      CHECK,
      { batchSize: BATCH, pollingIntervalSeconds: 0.5 },
      async (jobs) => {
        // One at a time, because a laptop can usually run only one AI request well.
        for (const job of jobs) await handlers.checkChat(job.data.chatId);
      },
    );
    await this.boss.work(RECHECK, async () => {
      await handlers.recheckWaiting();
    });
    // A promise that was fine yesterday can be broken today.
    await this.boss.schedule(RECHECK, '0 6 * * *');
  }

  async addChecks(chatIds: string[]): Promise<void> {
    if (chatIds.length === 0) return;
    await this.boss.insert(
      CHECK,
      chatIds.map((chatId) => ({ data: { chatId } })),
    );
  }

  /** Runs before the database closes, so a chat that is being checked can finish. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 5000 });
  }
}
