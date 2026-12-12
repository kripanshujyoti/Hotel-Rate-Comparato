/**
 * End-to-end tests of the 13 assessment scenarios:
 * HTTP API -> Temporal server -> worker -> activities -> mock supplier HTTP endpoints.
 *
 * By default a local Temporal server is downloaded and started automatically.
 *   TEMPORAL_TEST_ADDRESS=localhost:7233  use a server that is already running
 *   TEMPORAL_TEST_SERVER_PATH=/path/temporal  use an installed Temporal CLI binary
 */
import { randomUUID } from 'node:crypto';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import request from 'supertest';
import { createSupplierActivities } from '../../activities/supplierActivities';
import { createApp } from '../../app';
import {
  configureSupplier,
  resetSuppliers,
  startSupplierServer,
  waitFor,
} from '../../test/supplierServer';
import { workerOptions } from '../../workers/worker';
import { createTemporalSearchService } from '../searchService';

jest.setTimeout(60_000);

const TASK_QUEUE = `test-${randomUUID()}`;

async function createEnvironment(): Promise<TestWorkflowEnvironment> {
  const { TEMPORAL_TEST_ADDRESS: address, TEMPORAL_TEST_SERVER_PATH: path } = process.env;
  if (address) {
    return TestWorkflowEnvironment.createFromExistingServer({ address });
  }
  return TestWorkflowEnvironment.createLocal(
    path ? { server: { executable: { type: 'existing-path', path } } } : undefined,
  );
}

describe('hotelComparisonWorkflow end to end', () => {
  let temporal: TestWorkflowEnvironment;
  let suppliers: Awaited<ReturnType<typeof startSupplierServer>>;
  let worker: Worker;
  let workerRun: Promise<void>;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    temporal = await createEnvironment();
    suppliers = await startSupplierServer();
    worker = await Worker.create({
      ...workerOptions(createSupplierActivities(suppliers.config), TASK_QUEUE),
      connection: temporal.nativeConnection,
      namespace: temporal.namespace,
    });
    workerRun = worker.run();
    app = createApp({
      searchService: createTemporalSearchService(async () => temporal.client, TASK_QUEUE),
    });
  }, 180_000);

  afterAll(async () => {
    worker?.shutdown();
    await workerRun;
    await suppliers?.close();
    await temporal?.teardown();
  });

  beforeEach(() => {
    resetSuppliers();
    suppliers.requests.length = 0;
  });

  function search(city: string, workflowId = `hotel-search-${randomUUID()}`) {
    return request(app)
      .post('/api/search-hotels')
      .send({ city, checkIn: '2026-12-20', checkOut: '2026-12-25', workflowId })
      .then((response) => response);
  }

  async function history(workflowId: string) {
    const { events } = await temporal.client.workflow.getHandle(workflowId).fetchHistory();
    return events ?? [];
  }

  it('1. returns Supplier A when it is cheaper', async () => {
    const response = await search('Delhi');
    expect(response.status).toBe(200);
    expect(response.body.hotel).toMatchObject({ supplier: 'Supplier A', price: 4500 });
  });

  it('2. returns Supplier B when it is cheaper', async () => {
    const response = await search('Mumbai');
    expect(response.body.hotel).toMatchObject({ supplier: 'Supplier B', price: 6100 });
  });

  it('3. selects Supplier A when prices are equal', async () => {
    const response = await search('Jaipur');
    expect(response.body.hotel).toMatchObject({ supplier: 'Supplier A', price: 3200 });
  });

  it('4. returns Supplier B when Supplier A fails', async () => {
    configureSupplier('supplierA', { defaultMode: 'error' });
    const response = await search('Delhi');
    expect(response.body.hotel.supplier).toBe('Supplier B');
    expect(response.body.suppliers[0].status).toBe('failed');
    expect(suppliers.requestsTo('A')).toHaveLength(3);
    expect(suppliers.requestsTo('B')).toHaveLength(1);
  });

  it('5. returns Supplier A when Supplier B fails', async () => {
    configureSupplier('supplierB', { defaultMode: 'error' });
    const response = await search('Mumbai');
    expect(response.body.hotel.supplier).toBe('Supplier A');
    expect(response.body.suppliers[1].status).toBe('failed');
  });

  it('6. returns a meaningful error when both suppliers fail', async () => {
    configureSupplier('supplierA', { defaultMode: 'error' });
    configureSupplier('supplierB', { defaultMode: 'error' });
    const response = await search('Delhi');
    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('ALL_SUPPLIERS_FAILED');
    expect(suppliers.requests).toHaveLength(6);
  });

  it('7. uses Supplier B when Supplier A is empty, without retrying', async () => {
    const response = await search('Goa');
    expect(response.body.hotel.supplier).toBe('Supplier B');
    expect(response.body.suppliers[0].status).toBe('empty');
    expect(suppliers.requestsTo('A')).toHaveLength(1);
  });

  it('8. uses Supplier A when Supplier B is empty', async () => {
    const response = await search('Shimla');
    expect(response.body.hotel.supplier).toBe('Supplier A');
    expect(response.body.suppliers[1].status).toBe('empty');
  });

  it('9. reports "No hotels found" when both are empty', async () => {
    const response = await search('Atlantis');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'NO_HOTELS',
      message: 'No hotels found',
      hotel: null,
    });
  });

  it('10. cancels a supplier that takes over five seconds and uses the other', async () => {
    configureSupplier('supplierA', { defaultDelayMs: 9000 });
    const workflowId = `hotel-search-${randomUUID()}`;
    const startedAt = Date.now();

    const response = await search('Delhi', workflowId);
    const elapsed = Date.now() - startedAt;

    expect(response.body.hotel.supplier).toBe('Supplier B');
    expect(response.body.suppliers[0].status).toBe('timed_out');
    expect(elapsed).toBeGreaterThanOrEqual(4900);
    expect(elapsed).toBeLessThan(8000);
    await waitFor(() => suppliers.requestsTo('A')[0]!.aborted);
    const events = await history(workflowId);
    expect(events.some((e) => e.activityTaskCancelRequestedEventAttributes)).toBe(true);
  });

  it('11. retries Supplier A after two failures and succeeds on the third attempt', async () => {
    configureSupplier('supplierA', { defaultMode: 'flaky', defaultFailCount: 2 });
    const workflowId = `hotel-search-${randomUUID()}`;

    const response = await search('Delhi', workflowId);

    expect(response.body.hotel).toMatchObject({ supplier: 'Supplier A', price: 4500 });
    expect(suppliers.requestsTo('A')).toHaveLength(3);
    const attempts = (await history(workflowId)).map(
      (e) => e.activityTaskStartedEventAttributes?.attempt ?? 0,
    );
    expect(Math.max(...attempts)).toBe(3);
  });

  it('12. cancels the workflow and both supplier calls when the user cancels', async () => {
    configureSupplier('supplierA', { defaultDelayMs: 4000 });
    configureSupplier('supplierB', { defaultDelayMs: 4000 });
    const workflowId = `hotel-search-${randomUUID()}`;
    const pending = search('Delhi', workflowId);
    await waitFor(() => suppliers.requests.length === 2);

    const cancel = await request(app).post(`/api/search-hotels/${workflowId}/cancel`);
    const response = await pending;

    expect(cancel.status).toBe(202);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SEARCH_CANCELLED');
    const description = await temporal.client.workflow.getHandle(workflowId).describe();
    expect(description.status.name).toBe('CANCELLED');
    await waitFor(() => suppliers.requests.every((r) => r.aborted));

    const late = await request(app).post(`/api/search-hotels/${workflowId}/cancel`);
    expect(late.status).toBe(409);
  });

  it('13. runs both supplier activities in parallel', async () => {
    configureSupplier('supplierA', { defaultDelayMs: 1000 });
    configureSupplier('supplierB', { defaultDelayMs: 1000 });
    const workflowId = `hotel-search-${randomUUID()}`;

    await search('Delhi', workflowId);

    const [a] = suppliers.requestsTo('A');
    const [b] = suppliers.requestsTo('B');
    // Each request started before the other one finished.
    expect(a!.startedAt).toBeLessThan(b!.endedAt!);
    expect(b!.startedAt).toBeLessThan(a!.endedAt!);
    const events = await history(workflowId);
    const firstCompleted = events.findIndex((e) => e.activityTaskCompletedEventAttributes);
    const scheduledBefore = events
      .slice(0, firstCompleted)
      .filter((e) => e.activityTaskScheduledEventAttributes);
    expect(scheduledBefore).toHaveLength(2);
  });
});
