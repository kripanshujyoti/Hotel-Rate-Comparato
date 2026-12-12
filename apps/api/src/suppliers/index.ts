export { SupplierTimeoutError, SupplierUpstreamError } from './errors';
export { SUPPLIER_A_CATALOG, searchSupplierA } from './supplierA';
export { SUPPLIER_B_CATALOG, searchSupplierB } from './supplierB';
export {
  executeSupplierSearch,
  resetFlakyAttempts,
  type SupplierBehaviorConfig,
} from './supplierEngine';
export {
  MAX_SIMULATED_DELAY_MS,
  MAX_SIMULATED_TIMEOUT_MS,
  VALID_SUPPLIER_MODES,
  validateSupplierQuery,
  type RawSupplierQuery,
  type ValidatedSupplierQuery,
} from './validation';
