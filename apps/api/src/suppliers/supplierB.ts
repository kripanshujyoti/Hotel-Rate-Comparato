import type { SupplierHotel } from '@staysmart/shared';
import { env } from '../config/env';
import { buildCatalog } from './catalog';
import { executeSupplierSearch, type SupplierBehaviorConfig } from './supplierEngine';
import type { ValidatedSupplierQuery } from './validation';

export const SUPPLIER_B_CATALOG: readonly SupplierHotel[] = buildCatalog('Supplier B', [
  ['H101', 'Grand Palace Hotel', 'Delhi', 4800],
  ['H103', 'Lodhi Garden Inn', 'Delhi', 5600],
  ['H201', 'Marine Drive Suites', 'Mumbai', 6100],
  ['H301', 'Indiranagar Court', 'Bengaluru', 4200],
  ['H402', 'Pink City Residency', 'Jaipur', 3200],
  ['H601', 'Candolim Beach House', 'Goa', 5400],
  ['B-LDN-1', 'Covent Garden Courtyard', 'London', 16500],
  ['B-NYC-1', 'Gramercy Square Inn', 'New York', 20000],
]);

export async function searchSupplierB(
  query: ValidatedSupplierQuery,
  behaviorOverride?: Partial<SupplierBehaviorConfig>,
  signal?: AbortSignal,
): Promise<SupplierHotel[]> {
  return executeSupplierSearch(query, {
    supplier: 'Supplier B',
    catalog: SUPPLIER_B_CATALOG,
    behavior: { ...env.suppliers.supplierB, ...behaviorOverride },
    signal,
  });
}
