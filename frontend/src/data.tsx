import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import type {AppState} from './types';

export class ApiError extends Error {
  constructor(public status: number, public detail: unknown) {
    super(typeof detail === 'string' ? detail : 'The saved records changed. Please try again.');
  }
}
export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method, cache: 'no-store',
    ...(body !== undefined && {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new ApiError(response.status, payload.detail || 'Could not reach the local API.');
  }
  return response.status === 204 ? undefined as T : response.json();
}
export const DataContext = createContext<{state: AppState; refresh(): Promise<void>} | null>(null);
export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error('Accountable data is unavailable.');
  return value;
}
export function DataProvider({children}: {
  children: (status: {ready: boolean; notice: ReactNode}) => ReactNode;
}) {
  const [state, setState] = useState<AppState>();
  const [error, setError] = useState('');
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++latest.current;
    const data = await request<AppState>('/api/state');
    if (sequence === latest.current) { setState(data); setError(''); }
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function reload() { void refresh().catch(() => setError('Could not load your workspace. Check that the local server is running.')); }
    function scheduleMidnight() {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setHours(24, 0, 0, 50);
      timer = setTimeout(() => { reload(); scheduleMidnight(); }, tomorrow.getTime() - now.getTime());
    }
    function onVisible() { if (!document.hidden) reload(); }
    reload();
    scheduleMidnight();
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);
  const notice = error
    ? <div role="alert" className="error-banner">{error} <button onClick={() => void refresh().catch(() => {})}>Retry</button></div>
    : !state && <p role="status">Opening your workspace…</p>;
  return <DataContext.Provider value={state ? {state, refresh} : null}>
    {children({ready: !!state, notice})}
  </DataContext.Provider>;
}
