'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, errorText, IS_DEMO } from '@/lib/api';
import type { Status } from '@/lib/types';

const READERS = [
  {
    value: 'rules',
    name: 'Simple rules',
    text: 'Free and instant. Misses promises that are worded indirectly.',
  },
  {
    value: 'ollama',
    name: 'Ollama on your computer',
    text: 'Free. Chats never leave your computer. Speed depends on your hardware.',
  },
  {
    value: 'gemini',
    name: 'Gemini with your own key',
    text: 'Free up to a limit, then paid. Chats are sent to Google.',
  },
] as const;

const PAYMENTS = [
  {
    value: 'mock',
    name: 'Records in the import file',
    text: 'Free. Works with the sample chats and with your own file.',
  },
  {
    value: 'stripe',
    name: 'Stripe test account',
    text: 'Reads refunds only. Needs your own test key. Discounts cannot be checked.',
  },
] as const;

type Reader = (typeof READERS)[number]['value'];
type Payment = (typeof PAYMENTS)[number]['value'];

function envLines(reader: Reader, payment: Payment): string {
  const lines = [`AI_PROVIDER=${reader}`];
  if (reader === 'ollama') lines.push('OLLAMA_MODEL=paste-a-name-from-ollama-list');
  if (reader === 'gemini') lines.push('GEMINI_API_KEY=paste-your-key-here');
  lines.push(`PAYMENT_PROVIDER=${payment}`);
  if (payment === 'stripe') lines.push('STRIPE_SECRET_KEY=sk_test_paste-your-key-here');
  return lines.join('\n');
}

export function SetupScreen() {
  const [reader, setReader] = useState<Reader>('rules');
  const [payment, setPayment] = useState<Payment>('mock');
  const [copyMessage, setCopyMessage] = useState('');
  const env = envLines(reader, payment);

  async function copy() {
    try {
      await navigator.clipboard.writeText(env);
      setCopyMessage('Copied.');
    } catch {
      setCopyMessage('Copying is blocked. Select the text instead.');
    }
  }

  return (
    <>
      <h1 className="text-4xl sm:text-5xl">Choose how it runs</h1>
      <p className="mt-4 max-w-2xl text-lg text-soft">
        The app needs only PostgreSQL. AI and Stripe are optional, and your keys stay in a file on
        your own computer.
      </p>
      <div className="mt-8 grid items-start gap-8 md:grid-cols-2">
        <div className="space-y-8">
          <Choices
            legend="Who reads the chats?"
            name="reader"
            options={READERS}
            value={reader}
            onChange={setReader}
          />
          <Choices
            legend="Where do payment records come from?"
            name="payment"
            options={PAYMENTS}
            value={payment}
            onChange={setPayment}
          />
        </div>
        <div className="space-y-6">
          {!IS_DEMO && <RunningNow />}
          <section className="panel p-5">
            <h2 className="text-xl">Lines for your .env file</h2>
            <pre className="mt-3 rounded-md bg-paper p-4 font-mono text-sm break-all whitespace-pre-wrap">
              {env}
            </pre>
            <div className="mt-4 flex items-center gap-3">
              <button type="button" className="btn" onClick={copy}>
                Copy lines
              </button>
              <span role="status" className="text-soft">
                {copyMessage}
              </span>
            </div>
            <p className="mt-4 text-soft">
              Replace the same names in the .env file in the project folder. Then stop the app, run{' '}
              <code className="font-mono text-sm">npm run dev</code> again, and choose Check all
              again on the Cases page.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

function RunningNow() {
  const [status, setStatus] = useState<Status | null>(null);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    try {
      setStatus(await api.status());
      setProblem('');
    } catch (error) {
      setStatus(null);
      setProblem(errorText(error));
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <section className="panel p-5">
      <h2 className="text-xl">Running now</h2>
      <dl aria-live="polite" className="mt-3">
        {problem && <StatusLine name="API" ok={false} text={problem} />}
        {status && (
          <>
            <StatusLine name="API and database" ok text="Connected." />
            <StatusLine name="Reader" ok={status.reader.ready} text={status.reader.message} />
            <StatusLine name="Payments" ok text={status.payments.message} />
          </>
        )}
        {!status && !problem && <p className="text-soft">Checking...</p>}
      </dl>
      <button type="button" className="btn mt-4" onClick={load}>
        Check again
      </button>
    </section>
  );
}

function StatusLine({ name, ok, text }: { name: string; ok: boolean; text: string }) {
  return (
    <div className="border-t border-rule py-3 first:border-t-0">
      <dt className="flex justify-between gap-4 font-semibold">
        {name}
        <span style={{ color: ok ? 'var(--kept-text)' : 'var(--broken-text)' }}>
          {ok ? 'Working' : 'Problem'}
        </span>
      </dt>
      <dd className="text-soft">{text}</dd>
    </div>
  );
}

interface ChoicesProps<T extends string> {
  legend: string;
  name: string;
  options: readonly { value: T; name: string; text: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Choices<T extends string>({ legend, name, options, value, onChange }: ChoicesProps<T>) {
  return (
    <fieldset>
      <legend className="mb-3 font-display text-xl font-bold">{legend}</legend>
      <div className="space-y-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="panel flex gap-3 p-4 hover:border-ink has-checked:border-blue has-checked:shadow-[inset_0_0_0_1px_var(--blue)]"
          >
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="mt-1 size-4 shrink-0 accent-blue"
            />
            <span>
              <span className="block font-semibold">{option.name}</span>
              <span className="text-soft">{option.text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
