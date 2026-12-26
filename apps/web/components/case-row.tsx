'use client';

import { readableDay } from '@promise-check/checker';
import { useId, useState } from 'react';
import { IS_DEMO } from '@/lib/api';
import { describeRecord, fillColor, money } from '@/lib/format';
import type { CaseItem, Message } from '@/lib/types';
import { VerdictTag } from './verdict-tag';

interface Props {
  item: CaseItem;
  onHandled: (id: string, handled: boolean) => void;
}

export function CaseRow({ item, onHandled }: Props) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();

  return (
    <li className="border-rule not-first:border-t">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen(!open)}
        className="grid w-full gap-3 px-5 py-4 text-left hover:bg-paper/60 md:grid-cols-[1fr_9.5rem_1fr] md:items-center md:gap-6"
      >
        <span>
          <span className="block text-sm text-soft">
            {item.customer}, order {item.orderNumber}
            {item.handledAt && ' (handled)'}
          </span>
          <span className="font-medium">{saidText(item)}</span>
        </span>
        <span className="md:text-center">
          {item.verdict ? (
            <VerdictTag verdict={item.verdict} />
          ) : (
            <span className="text-sm font-semibold text-soft">
              {item.state === 'failed' ? 'Not checked' : 'In the queue'}
            </span>
          )}
        </span>
        <span>{didText(item)}</span>
      </button>

      {open && (
        <div
          id={detailsId}
          className="grid gap-8 border-t border-dashed border-rule px-5 py-6 md:grid-cols-2"
        >
          <section>
            <h3 className="mb-3 text-lg">Chat on {readableDay(item.chattedOn)}</h3>
            <ul className="space-y-2">
              {item.messages.map((message, index) => (
                <ChatMessage key={index} message={message} item={item} />
              ))}
            </ul>
          </section>
          <section>
            <h3 className="mb-3 text-lg">Shop records</h3>
            <dl className="font-mono text-sm">
              <Line name="Customer paid" value={money(item.paidCents)} />
              {item.dueOn && <Line name="Promise due by" value={readableDay(item.dueOn)} />}
              {item.records?.map((record, index) => (
                <Line key={index} name={`Record ${index + 1}`} value={describeRecord(record)} />
              ))}
              {item.records?.length === 0 && <Line name="Records" value="None found" />}
              {!!item.owedCents && <Line name="Still owed" value={money(item.owedCents)} />}
              {!!item.overCents && <Line name="Sent too much" value={money(item.overCents)} />}
            </dl>
            {item.readBy && (
              <p className="mt-4 text-sm text-soft">
                Chat read by {item.readBy === 'rules' ? 'simple rules' : item.readBy}.{' '}
                {item.usedBackup && item.note}
              </p>
            )}
            {item.verdict && !IS_DEMO && (
              <button
                type="button"
                className="btn mt-5"
                onClick={() => onHandled(item.id, !item.handledAt)}
              >
                {item.handledAt ? 'Mark as not handled' : 'Mark as handled'}
              </button>
            )}
          </section>
        </div>
      )}
    </li>
  );
}

function saidText(item: CaseItem): string {
  if (item.promise) return `“${item.promise.quote}”`;
  if (item.verdict === 'unclear') return 'The bot hinted at something, but not clearly.';
  if (item.verdict === 'no_promise') return 'The bot promised nothing.';
  return 'Not read yet.';
}

function didText(item: CaseItem): string {
  return item.problem ?? item.reason ?? 'Waiting for its turn.';
}

function Line({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-rule py-2">
      <dt className="text-soft">{name}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </div>
  );
}

function ChatMessage({ message, item }: { message: Message; item: CaseItem }) {
  const isBot = message.from === 'bot';
  const quote = item.promise?.quote ?? '';
  const start = isBot && quote ? message.text.indexOf(quote) : -1;
  return (
    <li
      className={`max-w-[92%] rounded-lg px-3 py-2 ${isBot ? 'ml-auto border border-rule' : 'bg-paper'}`}
    >
      <span className="block text-sm text-soft">{isBot ? 'Bot' : 'Customer'}</span>
      {start < 0 || !item.verdict ? (
        message.text
      ) : (
        <>
          {message.text.slice(0, start)}
          <mark
            className="text-ink"
            style={{
              background: `color-mix(in srgb, ${fillColor(item.verdict)} 22%, var(--sheet))`,
            }}
          >
            {quote}
          </mark>
          {message.text.slice(start + quote.length)}
        </>
      )}
    </li>
  );
}
