import { z } from 'zod';

const message = z.object({
  from: z.enum(['customer', 'bot']),
  text: z.string().trim().min(1).max(5000),
});

const record = z.object({
  kind: z.enum(['refund', 'discount']),
  amountCents: z.number().int().positive().max(100_000_000).nullable().default(null),
  code: z.string().max(100).nullable().default(null),
  recordedOn: z.iso.date(),
});

const chat = z.object({
  id: z.string().trim().min(1).max(200),
  orderNumber: z.string().trim().min(1).max(100),
  customer: z.string().trim().min(1).max(200),
  chattedOn: z.iso.date(),
  paidCents: z.number().int().min(0).max(100_000_000),
  paymentId: z.string().max(200).nullable().default(null),
  messages: z.array(message).min(1).max(200),
  records: z.array(record).max(100).default([]),
});

export const importSchema = z.object({ chats: z.array(chat).min(1).max(1000) });

export const trySchema = z.object({
  messages: z.array(message).min(1).max(50),
  refundCents: z.number().int().min(0).max(100_000_000),
  daysAgo: z.number().int().min(0).max(365),
});

export const handledSchema = z.object({ handled: z.boolean() });

export type ImportedChat = z.infer<typeof chat>;
export type TryInput = z.infer<typeof trySchema>;
