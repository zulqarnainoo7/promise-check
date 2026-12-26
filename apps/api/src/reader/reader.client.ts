import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ENV, type Env } from '../config/env.js';

const readingSchema = z.object({
  promise: z
    .object({
      kind: z.enum(['refund', 'discount']),
      quote: z.string(),
      amountCents: z.number().int().nullable(),
      percent: z.number().int().nullable(),
      days: z.number().int().nullable(),
      businessDays: z.boolean(),
      claimsDone: z.boolean(),
    })
    .nullable(),
  unclear: z.boolean(),
  readBy: z.enum(['rules', 'ollama', 'gemini']),
  usedBackup: z.boolean(),
  note: z.string().nullable(),
});

const healthSchema = z.object({
  provider: z.enum(['rules', 'ollama', 'gemini']),
  ready: z.boolean(),
  message: z.string(),
});

export type Reading = z.infer<typeof readingSchema>;
export type ReaderHealth = z.infer<typeof healthSchema>;
export interface ChatMessage {
  from: 'customer' | 'bot';
  text: string;
}

/** Talks to the Python service. Its answers are checked, not trusted. */
@Injectable()
export class ReaderClient {
  constructor(@Inject(ENV) private readonly env: Env) {}

  async read(messages: ChatMessage[]): Promise<Reading> {
    const response = await fetch(new URL('/read', this.env.READER_URL), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal: AbortSignal.timeout(150_000),
    });
    if (!response.ok) throw new Error(`The reader returned an error (${response.status}).`);
    return readingSchema.parse(await response.json());
  }

  async health(): Promise<ReaderHealth | null> {
    try {
      const response = await fetch(new URL('/health', this.env.READER_URL), {
        signal: AbortSignal.timeout(6000),
      });
      return healthSchema.parse(await response.json());
    } catch {
      return null;
    }
  }
}
