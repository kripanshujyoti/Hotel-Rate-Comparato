import type { HotelSearchParams } from '@staysmart/shared';

export type SearchQuery = HotelSearchParams;

export interface SearchValidationErrors {
  city?: string;
  checkIn?: string;
  checkOut?: string;
}
