'use client';

import type { Verdict } from '@promise-check/checker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText, IS_DEMO } from '@/lib/api';
import { money, NEEDS_ACTION, VERDICT_NAMES } from '@/lib/format';
import type { CaseItem } from '@/lib/types';
import { CaseRow } from './case-row';
import { VerdictSquares } from './verdict-squares';

const PAGE_SIZE = 25;

export function CasesScreen() {
  const [cases, setCases] = useState<CaseItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [undoId, setUndoId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(PAGE_SIZE);

  const load = useCallback(async () => {
    try {
      setCases(await api.cases());
      setProblem(null);
    } catch (error) {
      setProblem(errorText(error));
    }
  }, []);

  const queued = cases?.filter((item) => item.state === 'queued').length ?? 0;

  useEffect(() => {
    // Ask again only while something is still being checked.
    const timer = setTimeout(load, cases ? 800 : 0);
    if (cases && queued === 0) clearTimeout(timer);
    return () => clearTimeout(timer);
  }, [cases, queued, load]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage('');
    setUndoId(null);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(errorText(error));
    }
    await load();
    setBusy(false);
  }

  // Handled cases move to the end of the list, so a wrong click needs an easy way back.
  const setHandled = (id: string, handled: boolean) =>
    run(async () => {
      await api.setHandled(id, handled);
      if (handled) setUndoId(id);
      return handled ? 'Marked as handled and moved to the end of the list.' : 'Marked as open.';
    });

  const importSamples = () =>
    run(async () => `Added ${(await api.importSamples()).added} sample chats.`);

  const importFile = (file: File) =>
    run(async () => {
      let content: unknown;
      try {
        content = JSON.parse(await file.text());
      } catch {
        throw new Error('This file is not valid JSON.');
      }
      const { added, skipped } = await api.importFile(content);
      return `Added ${added} chats.${skipped ? ` Skipped ${skipped} that were already here.` : ''}`;
    });

  const visible = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (cases ?? []).filter(
      (item) =>
        (!verdict || item.verdict === verdict) &&
        (!words ||
          `${item.customer} ${item.orderNumber} ${item.promise?.quote ?? ''}`
            .toLowerCase()
            .includes(words)),
    );
  }, [cases, verdict, search]);

  if (!cases) {
    return problem ? (
      <Notice title="The dashboard cannot reach the API" text={problem}>
        <button type="button" className="btn btn-main" onClick={load}>
          Try again
        </button>
      </Notice>
    ) : (
      <p className="text-soft">Loading cases...</p>
    );
  }

  if (cases.length === 0) {
    return (
      <Notice
        title="Did your chatbot keep its word?"
        text="Add chats to find refunds and discounts that were promised but never sent. Start with 100 invented chats, or import a JSON file of your own."
      >
        <button type="button" className="btn btn-main" disabled={busy} onClick={importSamples}>
          Load 100 sample chats
        </button>
        <ImportButton disabled={busy} onFile={importFile} />
        <p role="status" className="w-full">
          {message}
        </p>
      </Notice>
    );
  }

  const failed = cases.filter((item) => item.state === 'failed').length;
  const backups = cases.filter((item) => item.usedBackup);

  return (
    <>
      <Summary cases={cases} />
      <div className="mt-8">
        <VerdictSquares
          cases={cases}
          selected={verdict}
          onSelect={(next) => {
            setVerdict(next);
            setShown(PAGE_SIZE);
          }}
        />
      </div>

      <div role="status" className="mt-6 space-y-1">
        {queued > 0 && (
          <p className="font-medium">
            Checking chats: {cases.length - queued} of {cases.length} done.
          </p>
        )}
        {failed > 0 && (
          <p className="font-medium">
            {failed} {failed === 1 ? 'chat' : 'chats'} could not be checked. Fix the problem shown
            in the list, then choose Check all again.
          </p>
        )}
        {backups.length > 0 && (
          <p className="font-medium">
            The AI did not read {backups.length} of these chats, so simple rules were used.{' '}
            {backups[0]?.note}
          </p>
        )}
        {problem && <p className="font-medium">{problem}</p>}
        <p>
          {message}{' '}
          {undoId && (
            <button
              type="button"
              className="font-semibold text-blue underline"
              onClick={() => setHandled(undoId, false)}
            >
              Undo
            </button>
          )}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Search by customer, order or promise"
          placeholder="Customer, order or promise"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setShown(PAGE_SIZE);
          }}
          className="field max-w-xs bg-sheet"
        />
        {!IS_DEMO && (
          <>
            <ImportButton disabled={busy} onFile={importFile} />
            <button
              type="button"
              className="btn"
              disabled={busy || queued > 0}
              onClick={() =>
                run(async () => `Checking ${(await api.recheck()).queued} chats again.`)
              }
            >
              Check all again
            </button>
            <DeleteButton
              disabled={busy}
              onDelete={() =>
                run(async () => {
                  await api.clear();
                  setVerdict(null);
                  return 'All chats were deleted.';
                })
              }
            />
          </>
        )}
      </div>

      <div
        aria-hidden
        className="mt-6 hidden grid-cols-[1fr_9.5rem_1fr] gap-6 px-5 pb-2 font-display font-semibold text-soft md:grid"
      >
        <span>What the bot said</span>
        <span className="text-center">Verdict</span>
        <span>What the shop did</span>
      </div>
      {visible.length > 0 ? (
        <ul className="panel mt-3 overflow-hidden md:mt-0" aria-label="Cases">
          {visible.slice(0, shown).map((item) => (
            <CaseRow key={item.id} item={item} onHandled={setHandled} />
          ))}
        </ul>
      ) : (
        <p className="panel p-5">
          No chats match{verdict ? ` “${VERDICT_NAMES[verdict]}”` : ''}
          {search && ` and “${search}”`}.
        </p>
      )}
      {visible.length > shown && (
        <button type="button" className="btn mt-4" onClick={() => setShown(shown + PAGE_SIZE)}>
          Show more ({visible.length - shown} left)
        </button>
      )}
    </>
  );
}

function Summary({ cases }: { cases: CaseItem[] }) {
  const open = cases.filter(
    (item) => item.verdict && NEEDS_ACTION.includes(item.verdict) && !item.handledAt,
  );
  const owed = open.reduce((sum, item) => sum + (item.owedCents ?? 0), 0);
  const over = open.reduce((sum, item) => sum + (item.overCents ?? 0), 0);
  const stillReading = cases.every((item) => item.state === 'queued');

  return (
    <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1fr_auto]">
      <h1 className="max-w-3xl text-4xl sm:text-5xl lg:text-6xl">
        {stillReading
          ? 'Reading your chats'
          : open.length === 0
            ? 'No broken promises found'
            : `${open.length} ${open.length === 1 ? 'promise needs' : 'promises need'} your attention`}
      </h1>
      <dl className="flex gap-10">
        <Amount name="Owed to customers" cents={owed} />
        <Amount name="Sent by mistake" cents={over} />
      </dl>
    </div>
  );
}

function Amount({ name, cents }: { name: string; cents: number }) {
  return (
    <div>
      <dt className="text-sm text-soft">{name}</dt>
      <dd className="font-mono text-2xl font-semibold tabular-nums sm:text-3xl">{money(cents)}</dd>
    </div>
  );
}

function Notice(props: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="py-10">
      <h1 className="max-w-3xl text-4xl sm:text-6xl">{props.title}</h1>
      <p className="mt-5 max-w-2xl text-lg text-soft">{props.text}</p>
      <div className="mt-8 flex flex-wrap gap-3">{props.children}</div>
    </section>
  );
}

function ImportButton({ disabled, onFile }: { disabled: boolean; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className="btn"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        Import a JSON file
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        aria-label="JSON file with chats"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          // Without this, choosing the same file again does nothing.
          event.target.value = '';
        }}
      />
    </>
  );
}

function DeleteButton({ disabled, onDelete }: { disabled: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn" disabled={disabled} onClick={() => setAsking(true)}>
        Delete all chats
      </button>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-medium">Delete every chat and result?</span>
      <button
        type="button"
        className="btn"
        onClick={() => {
          setAsking(false);
          onDelete();
        }}
      >
        Yes, delete
      </button>
      <button type="button" className="btn" autoFocus onClick={() => setAsking(false)}>
        Keep them
      </button>
    </span>
  );
}
