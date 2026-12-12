import { Router, type NextFunction, type Request, type Response } from 'express';
import type { SupplierHotel } from '@staysmart/shared';
import {
  searchSupplierA,
  searchSupplierB,
  validateSupplierQuery,
  type ValidatedSupplierQuery,
} from '../suppliers';

type SupplierSearchHandler = (
  query: ValidatedSupplierQuery,
  behaviorOverride?: undefined,
  signal?: AbortSignal,
) => Promise<SupplierHotel[]>;

function createSupplierRouter(searchFn: SupplierSearchHandler): Router {
  const router = Router();

  router.get('/hotels', async (req: Request, res: Response, next: NextFunction) => {
    const abortController = new AbortController();

    const handleClose = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    res.on('close', handleClose);

    try {
      const validated = validateSupplierQuery({
        city: req.query.city,
        checkIn: req.query.checkIn,
        checkOut: req.query.checkOut,
        mode: req.query.mode,
        delayMs: req.query.delayMs,
        timeoutMs: req.query.timeoutMs,
        failCount: req.query.failCount,
        requestId: req.query.requestId,
      });

      const result = await searchFn(validated, undefined, abortController.signal);
      if (!res.writableEnded) {
        res.status(200).json(result);
      }
    } catch (err) {
      if (!abortController.signal.aborted) {
        next(err);
      }
    } finally {
      res.off('close', handleClose);
    }
  });

  return router;
}

export const supplierARouter = createSupplierRouter(searchSupplierA);
export const supplierBRouter = createSupplierRouter(searchSupplierB);
