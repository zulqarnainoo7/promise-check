'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IS_DEMO } from '@/lib/api';

const PAGES = [
  { href: '/', name: 'Cases' },
  { href: '/try', name: 'Try a chat' },
  { href: '/setup', name: 'Setup' },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="border-b border-rule bg-sheet">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
        <span className="font-display text-xl font-bold">Promise Check</span>
        <nav aria-label="Pages" className="flex gap-1">
          {PAGES.map(({ href, name }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? 'page' : undefined}
              className="rounded-md px-3 py-2 font-medium text-soft hover:text-ink aria-[current=page]:bg-paper aria-[current=page]:text-ink"
            >
              {name}
            </Link>
          ))}
        </nav>
        {IS_DEMO && (
          <p className="text-sm text-soft sm:ml-auto">
            Read-only demo with invented chats.{' '}
            <a
              className="text-blue underline"
              href="https://github.com/zulqarnainoo7/promise-check"
            >
              Get the full app
            </a>
          </p>
        )}
      </div>
    </header>
  );
}
