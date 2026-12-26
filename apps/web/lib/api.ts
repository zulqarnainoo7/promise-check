import type { CaseItem, Status, TryInput, TryResult } from './types';

export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === 'true';
const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      ...(body !== undefined && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new Error('The API is not running. In the project folder, run: npm run dev');
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as { message?: string } | null;
  if (!response.ok) throw new Error(data?.message ?? `The API answered with ${response.status}.`);
  return data as T;
}

export interface ImportResult {
  added: number;
  skipped: number;
}

export const api = {
  cases: async (): Promise<CaseItem[]> => {
    if (!IS_DEMO) return request('/cases');
    const { default: demo } = await import('./demo-data.json');
    return demo.cases as unknown as CaseItem[];
  },
  status: () => request<Status>('/status'),
  importSamples: () => request<ImportResult>('/chats/samples', 'POST'),
  importFile: (content: unknown) => request<ImportResult>('/chats/import', 'POST', content),
  recheck: () => request<{ queued: number }>('/chats/recheck', 'POST'),
  clear: () => request<void>('/chats', 'DELETE'),
  setHandled: (id: string, handled: boolean) => request<void>(`/cases/${id}`, 'PATCH', { handled }),
  tryOne: (input: TryInput) => request<TryResult>('/try', 'POST', input),
};

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong.';
