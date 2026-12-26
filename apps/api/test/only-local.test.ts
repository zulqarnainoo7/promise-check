import { describe, expect, it, vi } from 'vitest';
import { onlyLocal } from '../dist/common/only-local.js';

function isAllowed(headers: { host?: string; origin?: string }): boolean {
  const next = vi.fn();
  const response = { status: () => response, json: () => response };
  onlyLocal('http://localhost:3000')({ headers } as never, response as never, next);
  return next.mock.calls.length === 1;
}

describe('onlyLocal', () => {
  it('allows the dashboard and command-line tools', () => {
    expect(isAllowed({ host: 'localhost:4000', origin: 'http://localhost:3000' })).toBe(true);
    expect(isAllowed({ host: '127.0.0.1:4000' })).toBe(true);
  });

  it('blocks other websites and faked host names', () => {
    expect(isAllowed({ host: 'localhost:4000', origin: 'https://evil.example' })).toBe(false);
    expect(isAllowed({ host: 'evil.example:4000' })).toBe(false);
    expect(isAllowed({ host: 'localhost.evil.example' })).toBe(false);
  });
});
