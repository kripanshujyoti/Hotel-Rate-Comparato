import type { SupplierHotel } from '@staysmart/shared';
import { env } from '../config/env';
import { buildCatalog } from './catalog';
import { executeSupplierSearch, type SupplierBehaviorConfig } from './supplierEngine';
import type { ValidatedSupplierQuery } from './validation';

export const SUPPLIER_A_CATALOG: readonly SupplierHotel[] = buildCatalog('Supplier A', [
  ['H101', 'Grand Palace Hotel', 'Delhi', 4500],
  ['H102', 'Connaught Residency', 'Delhi', 5200],
  ['H201', 'Marine Drive Suites', 'Mumbai', 6800],
  ['H301', 'Indiranagar Court', 'Bengaluru', 3900],
  ['H401', 'Amber Haveli', 'Jaipur', 3200],
  ['H501', 'Cedar Ridge Lodge', 'Shimla', 2900],
  ['A-LDN-1', 'Covent Garden Courtyard', 'London', 20300],
  ['A-NYC-1', 'The Mercer Loft Hotel', 'New York', 18500],
]);

export async function searchSupplierA(
  query: ValidatedSupplierQuery,
  behaviorOverride?: Partial<SupplierBehaviorConfig>,
  signal?: AbortSignal,
): Promise<SupplierHotel[]> {
  return executeSupplierSearch(query, {
    supplier: 'Supplier A',
    catalog: SUPPLIER_A_CATALOG,
    behavior: { ...env.suppliers.supplierA, ...behaviorOverride },
    signal,
  });
}
