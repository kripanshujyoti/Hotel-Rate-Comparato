import type { SupplierBehaviorMode, SupplierHotel, SupplierName } from '@staysmart/shared';
import { SupplierTimeoutError, SupplierUpstreamError } from './errors';
import type { ValidatedSupplierQuery } from './validation';

export interface SupplierBehaviorConfig {
  defaultMode: SupplierBehaviorMode;
  defaultDelayMs: number;
  defaultTimeoutMs: number;
  /** In "flaky" mode: how many attempts of one search fail before it succeeds. */
  defaultFailCount: number;
}

export interface SupplierEngineOptions {
  supplier: SupplierName;
  catalog: readonly SupplierHotel[];
  behavior: SupplierBehaviorConfig;
  signal?: AbortSignal;
}

const MAX_TRACKED_REQUESTS = 1000;
const flakyAttempts = new Map<string, number>();

export function resetFlakyAttempts(): void {
  flakyAttempts.clear();
}

/** Counts attempts per supplier and search, so each new search fails and recovers again. */
function nextFlakyAttempt(key: string): number {
  const attempt = (flakyAttempts.get(key) ?? 0) + 1;
  flakyAttempts.set(key, attempt);
  if (flakyAttempts.size > MAX_TRACKED_REQUESTS) {
    const oldest = flakyAttempts.keys().next().value;
    if (oldest !== undefined) {
      flakyAttempts.delete(oldest);
    }
  }
  return attempt;
}

export function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Request aborted'));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(new Error('Request aborted'));
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function executeSupplierSearch(
  query: ValidatedSupplierQuery,
  options: SupplierEngineOptions,
): Promise<SupplierHotel[]> {
  const mode = query.mode ?? options.behavior.defaultMode;
  const delayMs = query.delayMs ?? options.behavior.defaultDelayMs;
  const timeoutMs = query.timeoutMs ?? options.behavior.defaultTimeoutMs;

  if (mode === 'timeout') {
    await waitWithAbort(timeoutMs, options.signal);
    throw new SupplierTimeoutError(options.supplier, timeoutMs);
  }

  await waitWithAbort(delayMs, options.signal);

  if (mode === 'error') {
    throw new SupplierUpstreamError(options.supplier);
  }

  if (mode === 'flaky') {
    const failCount = query.failCount ?? options.behavior.defaultFailCount;
    const key = `${options.supplier}:${query.requestId ?? 'anonymous'}`;
    if (nextFlakyAttempt(key) <= failCount) {
      throw new SupplierUpstreamError(options.supplier);
    }
  }

  if (mode === 'empty') {
    return [];
  }

  const normalizedCity = query.city.toLowerCase();
  return options.catalog
    .filter((hotel) => hotel.city.toLowerCase() === normalizedCity)
    .map((hotel) => ({ ...hotel }));
}
