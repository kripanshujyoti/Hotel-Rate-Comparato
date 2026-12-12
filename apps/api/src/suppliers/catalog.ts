import type { SupplierHotel, SupplierName } from '@staysmart/shared';

type CatalogRow = [hotelId: string, name: string, city: string, price: number];

export function buildCatalog(supplier: SupplierName, rows: CatalogRow[]): SupplierHotel[] {
  return rows.map(([hotelId, name, city, price]) => ({ hotelId, name, city, price, supplier }));
}
