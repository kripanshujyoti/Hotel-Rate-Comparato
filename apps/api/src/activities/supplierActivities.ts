import { Context } from '@temporalio/activity';
import { ApplicationFailure } from '@temporalio/common';
import type { HotelSearchParams, SupplierHotel, SupplierName } from '@staysmart/shared';

const HEARTBEAT_INTERVAL_MS = 500;

export interface SupplierActivityConfig {
  supplierAUrl: string;
  supplierBUrl: string;
}

function isSupplierHotel(value: unknown): value is SupplierHotel {
  const hotel = value as Partial<SupplierHotel> | null;
  return (
    typeof hotel?.hotelId === 'string' &&
    typeof hotel.name === 'string' &&
    typeof hotel.city === 'string' &&
    typeof hotel.price === 'number' &&
    Number.isFinite(hotel.price) &&
    hotel.price > 0
  );
}

/**
 * Calls one supplier over HTTP. All network I/O lives here, never in workflow code.
 *
 * Heartbeats are what let the server deliver a cancellation to a running activity;
 * the activity's AbortSignal then aborts the HTTP request.
 */
async function requestHotels(
  supplier: SupplierName,
  baseUrl: string,
  params: HotelSearchParams,
): Promise<SupplierHotel[]> {
  const context = Context.current();
  const url = new URL(baseUrl);
  url.searchParams.set('city', params.city);
  url.searchParams.set('checkIn', params.checkIn);
  url.searchParams.set('checkOut', params.checkOut);
  // Stable across retries of one search, which the "flaky" mock mode relies on.
  const searchId = context.info.workflowExecution?.workflowId ?? context.info.activityId;
  url.searchParams.set('requestId', searchId);

  const heartbeat = setInterval(() => context.heartbeat(), HEARTBEAT_INTERVAL_MS);
  try {
    context.log.info('Calling supplier', { supplier, attempt: context.info.attempt });
    const response = await fetch(url, { signal: context.cancellationSignal });

    if (!response.ok) {
      const message = `${supplier} responded with HTTP ${response.status}`;
      // A 4xx means our request is wrong, so repeating it cannot help.
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        throw ApplicationFailure.nonRetryable(message, 'SupplierRequestRejected');
      }
      throw ApplicationFailure.retryable(message, 'SupplierUnavailable');
    }

    const body: unknown = await response.json();
    if (!Array.isArray(body) || !body.every(isSupplierHotel)) {
      throw ApplicationFailure.nonRetryable(
        `${supplier} returned a malformed response`,
        'SupplierInvalidResponse',
      );
    }
    // The workflow relies on the label, so set it here rather than trusting the payload.
    return body.map((hotel) => ({ ...hotel, supplier }));
  } catch (err) {
    // Report cancellation as cancellation, not as a supplier failure.
    if (context.cancellationSignal.aborted) {
      context.log.info('Supplier call cancelled', { supplier });
      throw context.cancellationSignal.reason;
    }
    throw err;
  } finally {
    clearInterval(heartbeat);
  }
}

export function createSupplierActivities(config: SupplierActivityConfig) {
  return {
    async fetchSupplierAHotels(params: HotelSearchParams): Promise<SupplierHotel[]> {
      return requestHotels('Supplier A', config.supplierAUrl, params);
    },
    async fetchSupplierBHotels(params: HotelSearchParams): Promise<SupplierHotel[]> {
      return requestHotels('Supplier B', config.supplierBUrl, params);
    },
  };
}

export type SupplierActivities = ReturnType<typeof createSupplierActivities>;
