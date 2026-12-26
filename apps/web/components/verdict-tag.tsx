import type { Verdict } from '@promise-check/checker';
import { fillColor, textColor, VERDICT_NAMES } from '@/lib/format';

export function VerdictTag({ verdict }: { verdict: Verdict }) {
  return (
    <span
      className="inline-block rounded-md px-3 py-1.5 text-center text-sm font-semibold"
      style={{
        color: textColor(verdict),
        background: `color-mix(in srgb, ${fillColor(verdict)} 14%, var(--sheet))`,
      }}
    >
      {VERDICT_NAMES[verdict]}
    </span>
  );
}
