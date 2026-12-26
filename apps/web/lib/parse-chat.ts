import type { Message } from './types';

/** Turns "Customer: hi" lines into messages. A line without a name continues the last message. */
export function parseChat(text: string): Message[] {
  const messages: Message[] = [];
  for (const line of text.split('\n')) {
    const match = /^\s*(customer|bot)\s*:\s*(.*)$/i.exec(line);
    const last = messages.at(-1);
    if (match) {
      messages.push({ from: match[1]!.toLowerCase() as Message['from'], text: match[2]!.trim() });
    } else if (line.trim() && last) {
      last.text = `${last.text} ${line.trim()}`.trim();
    }
  }
  return messages.filter((message) => message.text);
}
