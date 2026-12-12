import {
  ActivityCancellationType,
  ApplicationFailure,
  CancellationScope,
  CancelledFailure,
  TimeoutFailure,
  ActivityFailure,
  isCancellation,
  log,
  proxyActivities,
} from '@temporalio/workflow';
import type { HotelComparisonResult, HotelSearchParams, SupplierName } from '@staysmart/shared';
import type { SupplierActivities } from '../activities/supplierActivities';
import { compareSupplierResults, hasSupplierFailed, type SupplierAttempt } from './comparePrices';

/** Total time one supplier gets, including every retry. */
export const SUPPLIER_DEADLINE = '5 seconds';

export const ALL_SUPPLIERS_FAILED = 'AllSuppliersFailed';

const { fetchSupplierAHotels, fetchSupplierBHotels } = proxyActivities<SupplierActivities>({
  // Safety nets. In normal operation SUPPLIER_DEADLINE fires first.
  startToCloseTimeout: '6 seconds',
  scheduleToCloseTimeout: '10 seconds',
  // Required for a running activity to learn that it has been cancelled.
  heartbeatTimeout: '2 seconds',
  cancellationType: ActivityCancellationType.WAIT_CANCELLATION_COMPLETED,
  retry: {
    initialInterval: '500 milliseconds',
    backoffCoefficient: 2,
    maximumInterval: '2 seconds',
    maximumAttempts: 3,
  },
});

async function querySupplier(
  supplier: SupplierName,
  activity: SupplierActivities['fetchSupplierAHotels'],
  params: HotelSearchParams,
): Promise<SupplierAttempt> {
  try {
    // When the deadline passes, Temporal cancels the activity inside this scope.
    const hotels = await CancellationScope.withTimeout(SUPPLIER_DEADLINE, () => activity(params));
    return { outcome: { supplier, status: hotels.length > 0 ? 'ok' : 'empty' }, hotels };
  } catch (err) {
    // If the whole search was cancelled, do not turn that into a supplier result.
    if (CancellationScope.current().consideredCancelled) {
      throw err;
    }
    const timedOut =
      isCancellation(err) ||
      (err instanceof ActivityFailure && err.cause instanceof TimeoutFailure);
    log.warn('Supplier did not return a result', { supplier, timedOut });
    return { outcome: { supplier, status: timedOut ? 'timed_out' : 'failed' }, hotels: [] };
  }
}

export async function hotelComparisonWorkflow(
  params: HotelSearchParams,
): Promise<HotelComparisonResult> {
  // Both activities are scheduled before either is awaited, so they run concurrently.
  // allSettled lets both finish cancelling before the workflow closes.
  const [resultA, resultB] = await Promise.allSettled([
    querySupplier('Supplier A', fetchSupplierAHotels, params),
    querySupplier('Supplier B', fetchSupplierBHotels, params),
  ]);

  // Never report success for a search the user cancelled.
  if (CancellationScope.current().consideredCancelled) {
    throw new CancelledFailure('Hotel search cancelled');
  }
  if (resultA.status === 'rejected') {
    throw resultA.reason;
  }
  if (resultB.status === 'rejected') {
    throw resultB.reason;
  }

  if (hasSupplierFailed(resultA.value) && hasSupplierFailed(resultB.value)) {
    throw ApplicationFailure.nonRetryable(
      'Both hotel suppliers are unavailable. Please try again.',
      ALL_SUPPLIERS_FAILED,
    );
  }

  return compareSupplierResults(resultA.value, resultB.value);
}
