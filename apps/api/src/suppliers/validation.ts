import type { HotelSearchParams, SupplierBehaviorMode } from '@staysmart/shared';
import { ValidationError } from '../errors';
import { extractSingleString, parseSearchParams } from '../validation/search';

export const VALID_SUPPLIER_MODES: readonly SupplierBehaviorMode[] = [
  'normal',
  'empty',
  'error',
  'timeout',
  'flaky',
];

export const MAX_SIMULATED_DELAY_MS = 30_000;
export const MAX_SIMULATED_TIMEOUT_MS = 30_000;
export const MAX_SIMULATED_FAIL_COUNT = 10;

export interface RawSupplierQuery {
  city?: unknown;
  checkIn?: unknown;
  checkOut?: unknown;
  mode?: unknown;
  delayMs?: unknown;
  timeoutMs?: unknown;
  failCount?: unknown;
  requestId?: unknown;
}

export interface ValidatedSupplierQuery extends HotelSearchParams {
  mode?: SupplierBehaviorMode;
  delayMs?: number;
  timeoutMs?: number;
  failCount?: number;
  requestId?: string;
}

function parseOptionalBoundedInt(
  raw: unknown,
  fieldName: string,
  min: number,
  max: number,
  details: Record<string, string>,
): number | undefined {
  const str = extractSingleString(raw);
  if (str === undefined || str === '') {
    return undefined;
  }
  const parsed = str === null || !/^-?\d+$/.test(str) ? Number.NaN : Number.parseInt(str, 10);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    details[fieldName] = `${fieldName} must be an integer between ${min} and ${max}.`;
    return undefined;
  }
  return parsed;
}

export function validateSupplierQuery(raw: RawSupplierQuery): ValidatedSupplierQuery {
  const details: Record<string, string> = {};
  const params = parseSearchParams(raw, details);

  let mode: SupplierBehaviorMode | undefined;
  const rawMode = extractSingleString(raw.mode);
  if (rawMode !== undefined && rawMode !== '') {
    if (rawMode === null || !VALID_SUPPLIER_MODES.includes(rawMode as SupplierBehaviorMode)) {
      details.mode = `mode must be one of: ${VALID_SUPPLIER_MODES.join(', ')}.`;
    } else {
      mode = rawMode as SupplierBehaviorMode;
    }
  }

  const delayMs = parseOptionalBoundedInt(
    raw.delayMs,
    'delayMs',
    0,
    MAX_SIMULATED_DELAY_MS,
    details,
  );
  const timeoutMs = parseOptionalBoundedInt(
    raw.timeoutMs,
    'timeoutMs',
    1,
    MAX_SIMULATED_TIMEOUT_MS,
    details,
  );
  const failCount = parseOptionalBoundedInt(
    raw.failCount,
    'failCount',
    0,
    MAX_SIMULATED_FAIL_COUNT,
    details,
  );

  if (Object.keys(details).length > 0) {
    throw new ValidationError('Invalid supplier hotel search parameters.', details);
  }

  return {
    ...params,
    mode,
    delayMs,
    timeoutMs,
    failCount,
    requestId: extractSingleString(raw.requestId) || undefined,
  };
}
