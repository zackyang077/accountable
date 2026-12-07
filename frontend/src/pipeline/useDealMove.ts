import {useRef, useState} from 'react';
import {request, useData} from '../data';
import type {Deal} from '../types';
import {destination, moveDeals} from './board';

export function useDealMove() {
  const {state, refresh} = useData();
  const [preview, setPreview] = useState<Deal[] | null>(null);
  const [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const pending = useRef(false);
  async function reload() {
    try {
      await refresh();
      setPreview(null);
      setError('');
      setNeedsRefresh(false);
    } catch {
      setNeedsRefresh(true);
      setError('Move saved. Reload the board to see the latest records.');
    } finally { pending.current = false; }
  }
  async function move(id: number, over: string) {
    if (pending.current || needsRefresh) return;
    const target = destination(state.deals, id, over);
    const current = state.deals.find(d => d.id === id);
    if (!target || !current) return;
    if (current.stage === target.stage && current.position === target.position) return;
    pending.current = true;
    setError('');
    setPreview(moveDeals(state.deals, id, target, state.today));
    try {
      await request('/api/deals/' + id, 'PATCH', target);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The move could not be saved.');
      setPreview(null);
      pending.current = false;
      return;
    }
    await reload();
  }
  return {deals: preview ?? state.deals, optimistic: !!preview, move, error, needsRefresh, reload};
}
