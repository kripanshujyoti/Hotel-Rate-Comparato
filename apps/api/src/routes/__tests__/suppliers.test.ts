import request from 'supertest';
import { createApp } from '../../app';

describe('Mock Supplier API Endpoints', () => {
  const app = createApp();
  const validQuery = {
    city: 'London',
    checkIn: '2026-08-01',
    checkOut: '2026-08-04',
  };

  describe.each([
    { endpoint: '/supplierA/hotels', expectedSupplier: 'Supplier A' },
    { endpoint: '/supplierB/hotels', expectedSupplier: 'Supplier B' },
  ])('$endpoint ($expectedSupplier)', ({ endpoint, expectedSupplier }) => {
    it('returns 200 OK with a plain array of hotels', async () => {
      const response = await request(app).get(endpoint).query(validQuery);

      expect(response.status).toBe(200);
      expect(response.body.length).toBeGreaterThan(0);
      for (const hotel of response.body) {
        expect(hotel).toEqual({
          hotelId: expect.any(String),
          name: expect.any(String),
          city: 'London',
          price: expect.any(Number),
          supplier: expectedSupplier,
        });
      }
    });

    it('supports configurable delayMs parameter', async () => {
      const startedAt = Date.now();
      const response = await request(app)
        .get(endpoint)
        .query({ ...validQuery, delayMs: '50' });

      expect(response.status).toBe(200);
      expect(Date.now() - startedAt).toBeGreaterThanOrEqual(45);
    });

    it('returns an empty array when mode=empty or the city has no inventory', async () => {
      const modeEmpty = await request(app)
        .get(endpoint)
        .query({ ...validQuery, mode: 'empty' });
      expect(modeEmpty.status).toBe(200);
      expect(modeEmpty.body).toEqual([]);

      const unknownCity = await request(app)
        .get(endpoint)
        .query({ ...validQuery, city: 'Reykjavik' });
      expect(unknownCity.body).toEqual([]);
    });

    it('fails failCount times in flaky mode and then recovers', async () => {
      const query = {
        ...validQuery,
        mode: 'flaky',
        failCount: '2',
        requestId: `flaky-${endpoint}`,
      };
      const statuses: number[] = [];
      for (let i = 0; i < 3; i += 1) {
        statuses.push((await request(app).get(endpoint).query(query)).status);
      }
      expect(statuses).toEqual([500, 500, 200]);
    });

    it('returns 500 when mode=error is configured', async () => {
      const response = await request(app)
        .get(endpoint)
        .query({ ...validQuery, mode: 'error' });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('SUPPLIER_ERROR');
    });

    it('returns 504 when mode=timeout is configured', async () => {
      const response = await request(app)
        .get(endpoint)
        .query({ ...validQuery, mode: 'timeout', timeoutMs: '20' });

      expect(response.status).toBe(504);
      expect(response.body.error.code).toBe('SUPPLIER_TIMEOUT');
    });

    it('returns 400 validation errors for missing or invalid parameters', async () => {
      const missingCity = await request(app).get(endpoint).query({
        checkIn: '2026-08-01',
        checkOut: '2026-08-04',
      });
      expect(missingCity.status).toBe(400);
      expect(missingCity.body.error.code).toBe('VALIDATION_ERROR');
      expect(missingCity.body.error.details.city).toBeDefined();

      const invalidRange = await request(app).get(endpoint).query({
        city: 'London',
        checkIn: '2026-08-05',
        checkOut: '2026-08-03',
      });
      expect(invalidRange.status).toBe(400);
      expect(invalidRange.body.error.code).toBe('VALIDATION_ERROR');
      expect(invalidRange.body.error.details.checkOut).toBeDefined();
    });
  });

  it('serves independent datasets between /supplierA/hotels and /supplierB/hotels', async () => {
    const [resA, resB] = await Promise.all([
      request(app).get('/supplierA/hotels').query(validQuery),
      request(app).get('/supplierB/hotels').query(validQuery),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(resA.body).not.toEqual(resB.body);
  });
});
