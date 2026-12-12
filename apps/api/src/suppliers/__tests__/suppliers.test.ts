import {
  SUPPLIER_A_CATALOG,
  SUPPLIER_B_CATALOG,
  SupplierTimeoutError,
  SupplierUpstreamError,
  resetFlakyAttempts,
  searchSupplierA,
  searchSupplierB,
  type ValidatedSupplierQuery,
} from '../index';

const BASE_QUERY: ValidatedSupplierQuery = {
  city: 'delhi',
  checkIn: '2026-12-20',
  checkOut: '2026-12-25',
};

describe('mock supplier modules', () => {
  beforeEach(resetFlakyAttempts);

  it('keeps independent catalogs, each labelled with its own supplier', () => {
    expect(SUPPLIER_A_CATALOG.every((h) => h.supplier === 'Supplier A')).toBe(true);
    expect(SUPPLIER_B_CATALOG.every((h) => h.supplier === 'Supplier B')).toBe(true);
    expect(SUPPLIER_A_CATALOG).not.toEqual(SUPPLIER_B_CATALOG);
  });

  it('matches the city case-insensitively and returns the same data every time', async () => {
    const first = await searchSupplierA(BASE_QUERY);
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((h) => h.city === 'Delhi')).toBe(true);
    await expect(searchSupplierA(BASE_QUERY)).resolves.toEqual(first);
  });

  it('supports empty, error and timeout modes', async () => {
    await expect(searchSupplierB(BASE_QUERY, { defaultMode: 'empty' })).resolves.toEqual([]);
    await expect(searchSupplierA(BASE_QUERY, { defaultMode: 'error' })).rejects.toThrow(
      SupplierUpstreamError,
    );
    await expect(
      searchSupplierB(BASE_QUERY, { defaultMode: 'timeout', defaultTimeoutMs: 20 }),
    ).rejects.toThrow(SupplierTimeoutError);
  });

  it('recovers after temporary failures, counted separately per search', async () => {
    const flaky = { defaultMode: 'flaky' as const, defaultFailCount: 1 };
    const search = (requestId: string) => searchSupplierA({ ...BASE_QUERY, requestId }, flaky);

    await expect(search('one')).rejects.toThrow(SupplierUpstreamError);
    await expect(search('two')).rejects.toThrow(SupplierUpstreamError);
    await expect(search('one')).resolves.not.toHaveLength(0);
  });

  it('stops waiting when the request is aborted', async () => {
    const controller = new AbortController();
    const promise = searchSupplierA(BASE_QUERY, { defaultDelayMs: 5000 }, controller.signal);
    controller.abort();

    await expect(promise).rejects.toThrow('Request aborted');
  });
});
