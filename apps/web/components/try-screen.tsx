'use client';

import { readableDay } from '@promise-check/checker';
import { useState, type FormEvent } from 'react';
import { api, errorText, IS_DEMO } from '@/lib/api';
import demo from '@/lib/demo-data.json';
import { EXAMPLES, type Example } from '@/lib/examples';
import { money } from '@/lib/format';
import { parseChat } from '@/lib/parse-chat';
import type { TryResult } from '@/lib/types';
import { VerdictTag } from './verdict-tag';

const FIRST = EXAMPLES[0]!;
const demoResults = demo.tries as unknown as Record<string, TryResult>;

export function TryScreen() {
  const [chat, setChat] = useState(FIRST.chat);
  const [refund, setRefund] = useState(FIRST.refund);
  const [days, setDays] = useState(FIRST.days);
  const [result, setResult] = useState<TryResult | null>(
    IS_DEMO ? (demoResults[FIRST.id] ?? null) : null,
  );
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  function chooseExample(example: Example) {
    setChat(example.chat);
    setRefund(example.refund);
    setDays(example.days);
    setProblem('');
    setResult(IS_DEMO ? (demoResults[example.id] ?? null) : null);
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    const messages = parseChat(chat);
    setResult(null);
    if (messages.length === 0) {
      setProblem('Start each line with "Customer:" or "Bot:".');
      return;
    }
    setProblem('');
    setBusy(true);
    try {
      setResult(
        await api.tryOne({
          messages,
          refundCents: Math.round(Number(refund) * 100),
          daysAgo: Number(days),
        }),
      );
    } catch (error) {
      setProblem(errorText(error));
    }
    setBusy(false);
  }

  return (
    <>
      <h1 className="text-4xl sm:text-5xl">Check one chat</h1>
      <p className="mt-4 max-w-2xl text-lg text-soft">
        {IS_DEMO
          ? 'Choose an example to see a real result from the app. Download the project to check your own text.'
          : 'Write or paste any chat. Nothing on this page is saved.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example.id}
            type="button"
            className="btn"
            aria-pressed={chat === example.chat}
            onClick={() => chooseExample(example)}
          >
            {example.name}
          </button>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
        <form onSubmit={check} className="panel p-5">
          <label htmlFor="chat" className="mb-1.5 block font-semibold">
            Chat
          </label>
          <textarea
            id="chat"
            rows={9}
            required
            readOnly={IS_DEMO}
            value={chat}
            onChange={(event) => setChat(event.target.value)}
            className="field"
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="refund" className="mb-1.5 block font-semibold">
                Refund really sent ($)
              </label>
              <input
                id="refund"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                required
                readOnly={IS_DEMO}
                value={refund}
                onChange={(event) => setRefund(event.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="days" className="mb-1.5 block font-semibold">
                Days since the chat
              </label>
              <input
                id="days"
                type="number"
                min="0"
                max="365"
                required
                readOnly={IS_DEMO}
                value={days}
                onChange={(event) => setDays(event.target.value)}
                className="field"
              />
            </div>
          </div>
          {!IS_DEMO && (
            <button type="submit" className="btn btn-main mt-5" disabled={busy}>
              {busy ? 'Checking...' : 'Check this chat'}
            </button>
          )}
        </form>

        <section aria-live="polite" aria-label="Result" className="panel p-5">
          {problem ? (
            <p className="font-medium">{problem}</p>
          ) : result ? (
            <Result result={result} />
          ) : (
            <p className="text-soft">
              {busy ? 'Reading the chat...' : 'The result will appear here.'}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Result({ result }: { result: TryResult }) {
  const { promise } = result;
  const size =
    promise?.amountCents != null
      ? money(promise.amountCents)
      : promise?.percent != null
        ? `${promise.percent}%`
        : 'No amount given';
  return (
    <>
      <VerdictTag verdict={result.verdict} />
      <p className="mt-3 font-display text-2xl leading-snug font-semibold">{result.reason}</p>
      {promise && (
        <dl className="mt-5 space-y-3">
          <Fact name="Promise found" value={`“${promise.quote}”`} />
          <Fact name="Type" value={promise.kind === 'refund' ? 'Refund' : 'Discount'} />
          <Fact name="Amount" value={size} />
          {result.dueOn && <Fact name="Due by" value={readableDay(result.dueOn)} />}
        </dl>
      )}
      <p className="mt-5 text-sm text-soft">
        Read by {result.readBy === 'rules' ? 'simple rules' : result.readBy}.{' '}
        {result.usedBackup && result.note}
      </p>
    </>
  );
}

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div className="border-t border-rule pt-3">
      <dt className="text-sm text-soft">{name}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
