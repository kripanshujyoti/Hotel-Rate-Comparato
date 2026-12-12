import {
  Client,
  Connection,
  WorkflowExecutionAlreadyStartedError,
  WorkflowFailedError,
  WorkflowNotFoundError,
} from '@temporalio/client';
import { ApplicationFailure, CancelledFailure, TimeoutFailure } from '@temporalio/common';
import type { HotelComparisonResult, HotelSearchParams } from '@staysmart/shared';
import { env } from '../config/env';
import { ApiError } from '../errors';
import type { hotelComparisonWorkflow } from '../workflows/hotelComparisonWorkflow';

/** Upper bound on one search, so a request never hangs if no worker is running. */
const WORKFLOW_EXECUTION_TIMEOUT = '30 seconds';
const RPC_DEADLINE_MS = 5000;

export interface RunningSearch {
  result(): Promise<HotelComparisonResult>;
}

export interface HotelSearchService {
  start(workflowId: string, params: HotelSearchParams): Promise<RunningSearch>;
  cancel(workflowId: string): Promise<void>;
}

const temporalUnavailable = () =>
  new ApiError(503, 'TEMPORAL_UNAVAILABLE', 'The search service is unavailable. Please try again.');

/** Translates Temporal client errors into HTTP-shaped errors. */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (err instanceof WorkflowFailedError) {
    const { cause } = err;
    if (cause instanceof CancelledFailure) {
      return new ApiError(409, 'SEARCH_CANCELLED', 'The hotel search was cancelled.');
    }
    if (cause instanceof TimeoutFailure) {
      return new ApiError(504, 'SEARCH_TIMEOUT', 'The hotel search took too long.');
    }
    if (cause instanceof ApplicationFailure && cause.type === 'AllSuppliersFailed') {
      return new ApiError(502, 'ALL_SUPPLIERS_FAILED', cause.message);
    }
    return new ApiError(500, 'WORKFLOW_FAILED', 'The hotel search could not be completed.');
  }
  if (err instanceof WorkflowExecutionAlreadyStartedError) {
    return new ApiError(409, 'DUPLICATE_SEARCH', 'A search with this ID is already running.');
  }
  if (err instanceof WorkflowNotFoundError) {
    return new ApiError(404, 'SEARCH_NOT_FOUND', 'No search exists with this ID.');
  }
  console.error('[temporal] request failed', err);
  return temporalUnavailable();
}

export function createTemporalSearchService(
  getClient: () => Promise<Client>,
  taskQueue: string,
): HotelSearchService {
  return {
    async start(workflowId, params) {
      try {
        const client = await getClient();
        const handle = await client.withDeadline(Date.now() + RPC_DEADLINE_MS, () =>
          client.workflow.start<typeof hotelComparisonWorkflow>('hotelComparisonWorkflow', {
            args: [params],
            taskQueue,
            workflowId,
            workflowIdReusePolicy: 'REJECT_DUPLICATE',
            workflowExecutionTimeout: WORKFLOW_EXECUTION_TIMEOUT,
          }),
        );
        return {
          result: () =>
            handle.result().catch((err: unknown) => {
              throw toApiError(err);
            }),
        };
      } catch (err) {
        throw toApiError(err);
      }
    },

    async cancel(workflowId) {
      try {
        const client = await getClient();
        await client.withDeadline(Date.now() + RPC_DEADLINE_MS, async () => {
          const handle = client.workflow.getHandle(workflowId);
          const { status } = await handle.describe();
          if (status.name !== 'RUNNING') {
            throw new ApiError(409, 'SEARCH_ALREADY_FINISHED', 'This search has already finished.');
          }
          await handle.cancel();
        });
      } catch (err) {
        throw toApiError(err);
      }
    },
  };
}

let clientPromise: Promise<Client> | null = null;

/** Connects on first use, and retries on a later request if the server was down. */
function getDefaultClient(): Promise<Client> {
  clientPromise ??= Connection.connect({ address: env.temporal.address, connectTimeout: 3000 })
    .then((connection) => new Client({ connection, namespace: env.temporal.namespace }))
    .catch((err: unknown) => {
      clientPromise = null;
      throw err;
    });
  return clientPromise;
}

export const temporalSearchService = createTemporalSearchService(
  getDefaultClient,
  env.temporal.taskQueue,
);
