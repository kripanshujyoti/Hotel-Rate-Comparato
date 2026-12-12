import { ValidationError } from '../../errors';
import { validateSupplierQuery } from '../validation';

describe('validateSupplierQuery', () => {
  it('validates and normalizes valid query parameters', () => {
    const validated = validateSupplierQuery({
      city: '  New York  ',
      checkIn: '2026-07-10',
      checkOut: '2026-07-14',
      mode: 'normal',
      delayMs: '50',
      timeoutMs: '200',
    });

    expect(validated).toEqual({
      city: 'New York',
      checkIn: '2026-07-10',
      checkOut: '2026-07-14',
      mode: 'normal',
      delayMs: 50,
      timeoutMs: 200,
    });
  });

  it('rejects missing city, missing dates, and non-string array values', () => {
    expect(() =>
      validateSupplierQuery({
        city: '',
        checkIn: undefined,
        checkOut: ['2026-07-12'],
      }),
    ).toThrow(ValidationError);

    try {
      validateSupplierQuery({
        city: '',
        checkIn: undefined,
        checkOut: ['2026-07-12'],
      });
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      const validationErr = err as ValidationError;
      expect(validationErr.statusCode).toBe(400);
      expect(validationErr.details).toMatchObject({
        city: expect.any(String),
        checkIn: expect.any(String),
        checkOut: expect.any(String),
      });
    }
  });

  it('rejects invalid calendar dates such as 2026-02-30', () => {
    try {
      validateSupplierQuery({
        city: 'London',
        checkIn: '2026-02-30',
        checkOut: '2026-03-02',
      });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).details?.checkIn).toMatch(/valid calendar date/i);
    }
  });

  it('rejects checkOut equal to or earlier than checkIn', () => {
    try {
      validateSupplierQuery({
        city: 'Tokyo',
        checkIn: '2026-08-15',
        checkOut: '2026-08-15',
      });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).details?.checkOut).toMatch(/strictly after/i);
    }
  });

  it('rejects invalid mode, negative delayMs, and out-of-range timeoutMs', () => {
    try {
      validateSupplierQuery({
        city: 'Paris',
        checkIn: '2026-09-01',
        checkOut: '2026-09-03',
        mode: 'broken',
        delayMs: '-10',
        timeoutMs: '0',
      });
      throw new Error('Expected validation error');
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      const details = (err as ValidationError).details;
      expect(details?.mode).toBeDefined();
      expect(details?.delayMs).toBeDefined();
      expect(details?.timeoutMs).toBeDefined();
    }
  });
});
