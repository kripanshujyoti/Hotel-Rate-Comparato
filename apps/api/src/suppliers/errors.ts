import type { SupplierName } from '@staysmart/shared';
import { ApiError } from '../errors';

export class SupplierUpstreamError extends ApiError {
  public readonly supplier: SupplierName;

  constructor(supplier: SupplierName) {
    super(500, 'SUPPLIER_ERROR', `${supplier} mock supplier encountered an upstream server error.`);
    this.supplier = supplier;
  }
}

export class SupplierTimeoutError extends ApiError {
  public readonly supplier: SupplierName;
  public readonly timeoutMs: number;

  constructor(supplier: SupplierName, timeoutMs: number) {
    super(504, 'SUPPLIER_TIMEOUT', `${supplier} mock supplier timed out after ${timeoutMs}ms.`);
    this.supplier = supplier;
    this.timeoutMs = timeoutMs;
  }
}
