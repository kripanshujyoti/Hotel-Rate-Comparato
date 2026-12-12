import type { SupplierHotel, SupplierName } from './supplier';

export interface HotelSearchParams {
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface SearchHotelsRequest extends HotelSearchParams {
  /** Optional client-chosen ID so the search can be cancelled while it is still running. */
  workflowId?: string;
}

export type SupplierOutcomeStatus = 'ok' | 'empty' | 'failed' | 'timed_out';

export interface SupplierOutcome {
  supplier: SupplierName;
  status: SupplierOutcomeStatus;
  /** Present only when status is "ok". */
  cheapestPrice?: number;
}

export interface HotelComparisonResult {
  status: 'FOUND' | 'NO_HOTELS';
  message: string;
  hotel: SupplierHotel | null;
  suppliers: SupplierOutcome[];
}

export interface SearchHotelsResponse extends HotelSearchParams, HotelComparisonResult {
  workflowId: string;
}

export interface CancelSearchResponse {
  workflowId: string;
  status: 'CANCELLATION_REQUESTED';
}
