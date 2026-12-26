// Saves the results of the running app for the online demo, which has no server.
// Load the sample chats first, then run: node scripts/make-demo.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXAMPLES } from '../apps/web/lib/examples.ts';
import { parseChat } from '../apps/web/lib/parse-chat.ts';

const API = 'http://127.0.0.1:4000';

const cases = await (await fetch(`${API}/cases`)).json();
if (cases.some((item) => item.state !== 'checked'))
  throw new Error('Some chats are not checked yet.');
const sampleIds = cases.every((item) => /^\d{4}$/.test(item.orderNumber));
if (!sampleIds) throw new Error('Only the sample chats may be in the demo. Delete your own first.');

const tries = {};
for (const { id, chat, refund, days } of EXAMPLES) {
  const response = await fetch(`${API}/try`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      messages: parseChat(chat),
      refundCents: Number(refund) * 100,
      daysAgo: Number(days),
    }),
  });
  tries[id] = await response.json();
}

const file = join(import.meta.dirname, '..', 'apps', 'web', 'lib', 'demo-data.json');
writeFileSync(file, JSON.stringify({ cases, tries }));
console.log(`Saved ${cases.length} cases and ${EXAMPLES.length} examples.`);
