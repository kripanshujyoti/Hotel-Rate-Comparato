import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { WorkflowFailedError } from '@temporalio/client';
import { ApplicationFailure, CancelledFailure, TimeoutFailure } from '@temporalio/common';
import type { HotelComparisonResult } from '@staysmart/shared';
import request from 'supertest';
import { createApp } from '../../app';
import { ApiError } from '../../errors';
import { toApiError, type HotelSearchService } from '../../temporal/searchService';
import { waitFor } from '../../test/supplierServer';

const BODY = { city: 'Delhi', checkIn: '2026-12-20', checkOut: '2026-12-25' };

const RESULT: HotelComparisonResult = {
  status: 'FOUND',
  message: 'Cheapest hotel found',
  hotel: {
    hotelId: 'H101',
    name: 'Grand Palace Hotel',
    city: 'Delhi',
    price: 4500,
    supplier: 'Supplier A',
  },
  suppliers: [],
};

/** Stands in for Temporal so HTTP behaviour can be tested on its own. */
function fakeService(result: () => Promise<HotelComparisonResult> = async () => RESULT) {
  return {
    start: jest.fn<ReturnType<HotelSearchService['start']>, [string, unknown]>(async () => ({
      result,
    })),
    cancel: jest.fn<Promise<void>, [string]>(async () => {}),
  };
}

const workflowFailure = (cause: Error) =>
  toApiError(new WorkflowFailedError('failed', cause, 'NON_RETRYABLE_FAILURE'));

describe('POST /api/search-hotels', () => {
  it('starts a workflow with a unique ID and returns its result', async () => {
    const service = fakeService();
    const app = createApp({ searchService: service });

    const first = await request(app).post('/api/search-hotels').send(BODY);
    const second = await request(app).post('/api/search-hotels').send(BODY);

    expect(first.status).toBe(200);
    expect(first.body).toEqual({ workflowId: first.body.workflowId, ...BODY, ...RESULT });
    expect(first.body.workflowId).toMatch(/^hotel-search-/);
    expect(second.body.workflowId).not.toBe(first.body.workflowId);
    expect(service.start).toHaveBeenCalledWith(first.body.workflowId, BODY);
  });

  it('accepts a client-chosen workflow ID', async () => {
    const workflowId = 'hotel-search-1234abcd';
    const response = await request(createApp({ searchService: fakeService() }))
      .post('/api/search-hotels')
      .send({ ...BODY, workflowId });
    expect(response.body.workflowId).toBe(workflowId);
  });

  it.each([
    ['empty city', { ...BODY, city: '   ' }, 'city'],
    ['missing check-in', { ...BODY, checkIn: undefined }, 'checkIn'],
    ['impossible date', { ...BODY, checkIn: '2026-02-30' }, 'checkIn'],
    ['check-out not after check-in', { ...BODY, checkOut: BODY.checkIn }, 'checkOut'],
    ['foreign workflow ID', { ...BODY, workflowId: 'payroll-run' }, 'workflowId'],
  ])('rejects %s with 400 and starts nothing', async (_name, body, field) => {
    const service = fakeService();
    const response = await request(createApp({ searchService: service }))
      .post('/api/search-hotels')
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[field]).toBeDefined();
    expect(service.start).not.toHaveBeenCalled();
  });

  it('returns 400, not 500, for malformed JSON', async () => {
    const response = await request(createApp({ searchService: fakeService() }))
      .post('/api/search-hotels')
      .set('Content-Type', 'application/json')
      .send('{"city":');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_REQUEST_BODY');
  });

  it.each([
    [
      ApplicationFailure.nonRetryable('Both failed', 'AllSuppliersFailed'),
      502,
      'ALL_SUPPLIERS_FAILED',
    ],
    [new CancelledFailure('cancelled'), 409, 'SEARCH_CANCELLED'],
    [new TimeoutFailure('slow', undefined, 'START_TO_CLOSE'), 504, 'SEARCH_TIMEOUT'],
    [new Error('bug'), 500, 'WORKFLOW_FAILED'],
  ])('maps workflow failure %s to HTTP %i', async (cause, status, code) => {
    const service = fakeService(async () => {
      throw workflowFailure(cause);
    });
    const response = await request(createApp({ searchService: service }))
      .post('/api/search-hotels')
      .send(BODY);
    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
  });

  it('returns 503 when Temporal is unreachable', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const service = fakeService();
    service.start.mockRejectedValueOnce(toApiError(new Error('connect ECONNREFUSED')));
    const response = await request(createApp({ searchService: service }))
      .post('/api/search-hotels')
      .send(BODY);
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('TEMPORAL_UNAVAILABLE');
  });

  it('cancels the workflow when the client disconnects', async () => {
    const service = fakeService(() => new Promise(() => {}));
    const server = createApp({ searchService: service }).listen(0);
    const { port } = server.address() as AddressInfo;
    const client = http.request({
      port,
      method: 'POST',
      path: '/api/search-hotels',
      headers: { 'Content-Type': 'application/json' },
    });
    client.on('error', () => {});
    client.end(JSON.stringify(BODY));

    await waitFor(() => service.start.mock.calls.length === 1);
    client.destroy();

    await waitFor(() => service.cancel.mock.calls.length === 1);
    expect(service.cancel).toHaveBeenCalledWith(service.start.mock.calls[0]![0]);
    server.closeAllConnections();
    server.close();
  });
});

describe('POST /api/search-hotels/:workflowId/cancel', () => {
  const url = '/api/search-hotels/hotel-search-1234abcd/cancel';

  it('returns 202 and cancels that workflow', async () => {
    const service = fakeService();
    const response = await request(createApp({ searchService: service })).post(url);
    expect(response.status).toBe(202);
    expect(service.cancel).toHaveBeenCalledWith('hotel-search-1234abcd');
  });

  it('passes through "not found"', async () => {
    const service = fakeService();
    service.cancel.mockRejectedValueOnce(new ApiError(404, 'SEARCH_NOT_FOUND', 'No search'));
    const response = await request(createApp({ searchService: service })).post(url);
    expect(response.status).toBe(404);
  });
});
