/** Pure price-comparison rules. Deterministic, so it is safe to run inside a workflow. */
import type { HotelComparisonResult, SupplierHotel, SupplierOutcome } from '@staysmart/shared';

export interface SupplierAttempt {
  outcome: Omit<SupplierOutcome, 'cheapestPrice'>;
  hotels: SupplierHotel[];
}

/** Returns the first hotel with the lowest price, or null for an empty list. */
export function findCheapest(hotels: readonly SupplierHotel[]): SupplierHotel | null {
  return hotels.reduce<SupplierHotel | null>(
    (best, hotel) => (best === null || hotel.price < best.price ? hotel : best),
    null,
  );
}

export function hasSupplierFailed(attempt: SupplierAttempt): boolean {
  return attempt.outcome.status === 'failed' || attempt.outcome.status === 'timed_out';
}

export function compareSupplierResults(
  supplierA: SupplierAttempt,
  supplierB: SupplierAttempt,
): HotelComparisonResult {
  const cheapestA = findCheapest(supplierA.hotels);
  const cheapestB = findCheapest(supplierB.hotels);

  // Supplier A wins a tie: B is chosen only when it is strictly cheaper.
  const winner =
    cheapestB && (!cheapestA || cheapestB.price < cheapestA.price) ? cheapestB : cheapestA;

  const suppliers: SupplierOutcome[] = [
    { ...supplierA.outcome, ...(cheapestA ? { cheapestPrice: cheapestA.price } : {}) },
    { ...supplierB.outcome, ...(cheapestB ? { cheapestPrice: cheapestB.price } : {}) },
  ];

  return winner
    ? { status: 'FOUND', message: 'Cheapest hotel found', hotel: winner, suppliers }
    : { status: 'NO_HOTELS', message: 'No hotels found', hotel: null, suppliers };
}
