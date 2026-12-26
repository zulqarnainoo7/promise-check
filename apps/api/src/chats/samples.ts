import { readFile } from 'node:fs/promises';
import { addDays, formatDay, parseDay } from '@promise-check/checker';
import { importSchema, type ImportedChat } from './chats.schema.js';

const SAMPLES = new URL('../../../../samples/chats.json', import.meta.url);

interface Sample extends Omit<ImportedChat, 'chattedOn' | 'records' | 'paymentId'> {
  daysAgo: number;
  records: {
    kind: string;
    amountCents: number | null;
    code: string | null;
    daysAfterChat: number;
  }[];
}

/** Sample dates are relative to today. Fixed dates would make every "waiting" case expire. */
export async function loadSamples(today: string): Promise<ImportedChat[]> {
  const samples = JSON.parse(await readFile(SAMPLES, 'utf8')) as Sample[];
  const chats = samples.map(({ daysAgo, records, ...sample }) => {
    const chatDate = parseDay(today);
    chatDate.setUTCDate(chatDate.getUTCDate() - daysAgo);
    const chattedOn = formatDay(chatDate);
    return {
      ...sample,
      chattedOn,
      records: records.map(({ daysAfterChat, ...record }) => ({
        ...record,
        recordedOn: addDays(chattedOn, daysAfterChat, false),
      })),
    };
  });
  return importSchema.parse({ chats }).chats;
}
