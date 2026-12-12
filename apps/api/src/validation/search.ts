import type { HotelSearchParams } from '@staysmart/shared';

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Returns undefined when absent, null when not a single string (e.g. ?city=a&city=b). */
export function extractSingleString(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    return null;
  }
  return value.trim();
}

function parseIsoCalendarDate(value: string): Date | null {
  const match = ISO_DATE_REGEX.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }
  return utcDate;
}

function parseDateField(
  raw: unknown,
  field: 'checkIn' | 'checkOut',
  details: Record<string, string>,
): { value: string; date: Date } | null {
  const value = extractSingleString(raw);
  if (value === undefined || value === '') {
    details[field] = `${field} is required in YYYY-MM-DD format.`;
    return null;
  }
  if (value === null) {
    details[field] = `${field} must be a single string value in YYYY-MM-DD format.`;
    return null;
  }
  const date = parseIsoCalendarDate(value);
  if (!date) {
    details[field] = `${field} must be a valid calendar date in YYYY-MM-DD format.`;
    return null;
  }
  return { value, date };
}

/**
 * Validates city, checkIn and checkOut. Problems are written into `details`,
 * so callers can add their own field errors before throwing.
 */
export function parseSearchParams(
  raw: { city?: unknown; checkIn?: unknown; checkOut?: unknown },
  details: Record<string, string>,
): HotelSearchParams {
  const city = extractSingleString(raw.city);
  if (city === undefined || city === '') {
    details.city = 'city is required and must be a non-empty string.';
  } else if (city === null) {
    details.city = 'city must be a single string value.';
  } else if (city.length < 2 || city.length > 100) {
    details.city = 'city must be between 2 and 100 characters.';
  }

  const checkIn = parseDateField(raw.checkIn, 'checkIn', details);
  const checkOut = parseDateField(raw.checkOut, 'checkOut', details);

  if (checkIn && checkOut && checkOut.date <= checkIn.date) {
    details.checkOut = 'checkOut must be strictly after checkIn.';
  }

  return { city: city ?? '', checkIn: checkIn?.value ?? '', checkOut: checkOut?.value ?? '' };
}
