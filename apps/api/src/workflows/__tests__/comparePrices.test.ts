import type { SupplierHotel, SupplierName, SupplierOutcomeStatus } from '@staysmart/shared';
import { compareSupplierResults, findCheapest, type SupplierAttempt } from '../comparePrices';

const hotel = (supplier: SupplierName, hotelId: string, price: number): SupplierHotel => ({
  hotelId,
  name: `Hotel ${hotelId}`,
  city: 'Delhi',
  price,
  supplier,
});

const attempt = (
  supplier: SupplierName,
  prices: number[],
  status: SupplierOutcomeStatus = prices.length ? 'ok' : 'empty',
): SupplierAttempt => ({
  outcome: { supplier, status },
  hotels: prices.map((price, i) => hotel(supplier, `${supplier.slice(-1)}${i}`, price)),
});

const winner = (a: number[], b: number[]) =>
  compareSupplierResults(attempt('Supplier A', a), attempt('Supplier B', b)).hotel;

describe('price comparison', () => {
  it('1. returns Supplier A when it is cheaper', () => {
    expect(winner([4500], [4800])).toMatchObject({ supplier: 'Supplier A', price: 4500 });
  });

  it('2. returns Supplier B when it is cheaper', () => {
    expect(winner([6800], [6100])).toMatchObject({ supplier: 'Supplier B', price: 6100 });
  });

  it('3. selects Supplier A when prices are equal', () => {
    expect(winner([3200], [3200])).toMatchObject({ supplier: 'Supplier A' });
  });

  it('compares the cheapest hotel of each supplier, not the first', () => {
    expect(winner([9000, 5000], [8000, 4000, 7000])).toMatchObject({
      supplier: 'Supplier B',
      price: 4000,
    });
  });

  it('7. and 8. uses the other supplier when one is empty', () => {
    expect(winner([], [5400])).toMatchObject({ supplier: 'Supplier B' });
    expect(winner([2900], [])).toMatchObject({ supplier: 'Supplier A' });
  });

  it('9. reports "No hotels found" when both are empty', () => {
    const result = compareSupplierResults(attempt('Supplier A', []), attempt('Supplier B', []));
    expect(result).toMatchObject({ status: 'NO_HOTELS', message: 'No hotels found', hotel: null });
  });

  it('4. and 5. keeps a failed supplier distinct from an empty one', () => {
    const result = compareSupplierResults(
      attempt('Supplier A', [], 'failed'),
      attempt('Supplier B', [4800]),
    );
    expect(result.hotel?.supplier).toBe('Supplier B');
    expect(result.suppliers).toEqual([
      { supplier: 'Supplier A', status: 'failed' },
      { supplier: 'Supplier B', status: 'ok', cheapestPrice: 4800 },
    ]);
  });

  it('keeps the first of two equally cheap hotels', () => {
    const hotels = [hotel('Supplier A', 'first', 100), hotel('Supplier A', 'second', 100)];
    expect(findCheapest(hotels)?.hotelId).toBe('first');
  });
});
