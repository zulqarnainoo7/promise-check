import type { Verdict } from '@promise-check/checker';
import { fillColor, VERDICT_NAMES, VERDICTS } from '@/lib/format';
import type { CaseItem } from '@/lib/types';

/** More squares than this are too small to see, so each square then stands for several chats. */
const MAX_SQUARES = 200;

interface Props {
  cases: CaseItem[];
  selected: Verdict | null;
  onSelect: (verdict: Verdict | null) => void;
}

/** One square per chat, grouped by verdict. Each group is also a filter for the list below. */
export function VerdictSquares({ cases, selected, onSelect }: Props) {
  const checked = cases.filter((item) => item.verdict);
  const perSquare = Math.max(1, Math.ceil(checked.length / MAX_SQUARES));
  const groups = VERDICTS.map((verdict) => ({
    verdict,
    count: checked.filter((item) => item.verdict === verdict).length,
  })).filter((group) => group.count > 0);

  return (
    <section aria-label="Filter by verdict">
      <div className="flex flex-wrap gap-2">
        {groups.map(({ verdict, count }) => (
          <button
            key={verdict}
            type="button"
            aria-pressed={selected === verdict}
            onClick={() => onSelect(selected === verdict ? null : verdict)}
            className="flex min-w-28 flex-col rounded-lg border border-transparent bg-sheet p-3 text-left hover:border-ink aria-pressed:border-ink aria-pressed:shadow-[inset_0_0_0_1px_var(--ink)]"
          >
            <span className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums">{count}</span>
              <span className="text-sm">{VERDICT_NAMES[verdict]}</span>
            </span>
            <span aria-hidden className="mt-2 grid grid-flow-col grid-rows-5 justify-start gap-1">
              {Array.from({ length: Math.ceil(count / perSquare) }, (_, index) => (
                <span
                  key={index}
                  className="square size-3.5 rounded-[3px]"
                  style={{ background: fillColor(verdict) }}
                />
              ))}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-soft">
        {perSquare === 1 ? 'One square is one chat.' : `One square is up to ${perSquare} chats.`}{' '}
        Choose a group to see only those chats.
        {checked.some((item) => item.readBy === 'rules') &&
          ' Simple rules miss promises that are worded indirectly, so “No promise” is not certain.'}
      </p>
    </section>
  );
}
