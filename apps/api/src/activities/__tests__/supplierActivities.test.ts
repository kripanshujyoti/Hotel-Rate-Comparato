import { CancelledFailure } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';
import {
  configureSupplier,
  resetSuppliers,
  startSupplierServer,
  waitFor,
} from '../../test/supplierServer';
import { createSupplierActivities } from '../supplierActivities';

const PARAMS = { city: 'Delhi', checkIn: '2026-12-20', checkOut: '2026-12-25' };

describe('supplier activities (real HTTP against the mock suppliers)', () => {
  let server: Awaited<ReturnType<typeof startSupplierServer>>;
  let activities: ReturnType<typeof createSupplierActivities>;

  beforeAll(async () => {
    server = await startSupplierServer();
    activities = createSupplierActivities(server.config);
  });
  afterAll(async () => {
    await server.close();
  });
  beforeEach(() => {
    resetSuppliers();
    server.requests.length = 0;
  });

  const run = () => new MockActivityEnvironment().run(activities.fetchSupplierAHotels, PARAMS);

  it('returns hotels in the required shape', async () => {
    await expect(run()).resolves.toContainEqual({
      hotelId: 'H101',
      name: 'Grand Palace Hotel',
      city: 'Delhi',
      price: 4500,
      supplier: 'Supplier A',
    });
  });

  it('treats an empty list as success', async () => {
    configureSupplier('supplierA', { defaultMode: 'empty' });
    await expect(run()).resolves.toEqual([]);
  });

  it('throws a retryable failure on HTTP 500', async () => {
    configureSupplier('supplierA', { defaultMode: 'error' });
    await expect(run()).rejects.toMatchObject({
      type: 'SupplierUnavailable',
      nonRetryable: false,
    });
  });

  it('does not retry a request the supplier rejects (HTTP 4xx)', async () => {
    const bad = createSupplierActivities({
      ...server.config,
      supplierAUrl: `${server.config.supplierAUrl}?mode=nonsense`,
    });
    await expect(
      new MockActivityEnvironment().run(bad.fetchSupplierAHotels, PARAMS),
    ).rejects.toMatchObject({ type: 'SupplierRequestRejected', nonRetryable: true });
  });

  it('heartbeats and aborts the HTTP request when cancelled', async () => {
    configureSupplier('supplierA', { defaultDelayMs: 10_000 });
    const environment = new MockActivityEnvironment();
    let heartbeats = 0;
    environment.on('heartbeat', () => (heartbeats += 1));

    const outcome = environment.run(activities.fetchSupplierAHotels, PARAMS);
    const rejection = expect(outcome).rejects.toBeInstanceOf(CancelledFailure);
    await waitFor(() => server.requests.length === 1 && heartbeats > 0);
    environment.cancel();

    await rejection;
    await waitFor(() => server.requests[0]!.aborted);
  });
});
