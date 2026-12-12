import { useCallback, useEffect, useRef, useState } from 'react';
import type { SearchHotelsResponse } from '@staysmart/shared';
import { cancelSearch, searchHotels, SearchApiError } from '../api/hotelApi';
import type { SearchQuery } from '../types/hotel';

export type SearchState =
  | { status: 'idle' }
  | { status: 'loading' | 'cancelling' | 'cancelled'; query: SearchQuery }
  | { status: 'success'; query: SearchQuery; response: SearchHotelsResponse }
  | { status: 'error'; query: SearchQuery; code: string; message: string };

interface ActiveSearch {
  workflowId: string;
  controller: AbortController;
  cancelled: boolean;
}

function createWorkflowId(): string {
  // randomUUID only exists on https and localhost.
  const unique =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `hotel-search-${unique}`;
}

export function useHotelSearch() {
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const activeRef = useRef<ActiveSearch | null>(null);

  const search = useCallback(async (query: SearchQuery) => {
    // One search at a time. A ref, unlike state, is updated immediately.
    if (activeRef.current) {
      return;
    }
    const active: ActiveSearch = {
      workflowId: createWorkflowId(),
      controller: new AbortController(),
      cancelled: false,
    };
    activeRef.current = active;
    setState({ status: 'loading', query });

    try {
      const response = await searchHotels(
        { ...query, workflowId: active.workflowId },
        active.controller.signal,
      );
      if (!active.cancelled) {
        setState({ status: 'success', query, response });
      }
    } catch (err) {
      if (!active.cancelled) {
        const code = err instanceof SearchApiError ? err.code : 'UNKNOWN';
        const message = err instanceof Error ? err.message : 'The search failed unexpectedly.';
        setState(
          code === 'SEARCH_CANCELLED'
            ? { status: 'cancelled', query }
            : { status: 'error', query, code, message },
        );
      }
    } finally {
      // While cancelling, cancel() releases the slot itself.
      if (activeRef.current === active && !active.cancelled) {
        activeRef.current = null;
      }
    }
  }, []);

  const cancel = useCallback(async () => {
    const active = activeRef.current;
    if (!active || active.cancelled) {
      return;
    }
    active.cancelled = true;
    setState((prev) => ('query' in prev ? { status: 'cancelling', query: prev.query } : prev));
    try {
      await cancelSearch(active.workflowId);
    } catch {
      // Closing the connection below also makes the server cancel the workflow.
    } finally {
      active.controller.abort();
      if (activeRef.current === active) {
        activeRef.current = null;
        setState((prev) => ('query' in prev ? { status: 'cancelled', query: prev.query } : prev));
      }
    }
  }, []);

  const reset = useCallback(() => {
    if (activeRef.current) {
      activeRef.current.cancelled = true;
      activeRef.current.controller.abort();
      activeRef.current = null;
    }
    setState({ status: 'idle' });
  }, []);

  useEffect(() => () => activeRef.current?.controller.abort(), []);

  return { state, search, cancel, reset };
}
