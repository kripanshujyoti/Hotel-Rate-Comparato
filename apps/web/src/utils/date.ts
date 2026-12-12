import type { SearchQuery, SearchValidationErrors } from '../types/hotel';

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const date = new Date(year, month, day + days);
  return formatIsoDate(date);
}

export function getDefaultStayDates(): { checkIn: string; checkOut: string } {
  const today = new Date();
  const checkInDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
  const checkOutDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 10);
  return {
    checkIn: formatIsoDate(checkInDate),
    checkOut: formatIsoDate(checkOutDate),
  };
}

export function calculateNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) {
    return 0;
  }
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  const diffMs = end.getTime() - start.getTime();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return 0;
  }
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) {
    return '';
  }
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function validateSearchQuery(query: SearchQuery): SearchValidationErrors {
  const errors: SearchValidationErrors = {};

  if (!query.city.trim()) {
    errors.city = 'Please enter a destination city.';
  }

  if (!query.checkIn) {
    errors.checkIn = 'Please select a check-in date.';
  }

  if (!query.checkOut) {
    errors.checkOut = 'Please select a check-out date.';
  } else if (query.checkIn && query.checkOut <= query.checkIn) {
    errors.checkOut = 'Check-out date must be after check-in date.';
  }

  return errors;
}
