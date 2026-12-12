export type SupplierName = 'Supplier A' | 'Supplier B';

export type SupplierBehaviorMode = 'normal' | 'empty' | 'error' | 'timeout' | 'flaky';

/** One hotel as returned by GET /supplierA/hotels and GET /supplierB/hotels. */
export interface SupplierHotel {
  hotelId: string;
  name: string;
  city: string;
  /** Price per night in INR. */
  price: number;
  supplier: SupplierName;
}
