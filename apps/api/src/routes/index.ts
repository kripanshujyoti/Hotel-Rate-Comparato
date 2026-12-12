import { Router } from 'express';
import type { HotelSearchService } from '../temporal/searchService';
import { healthRouter } from './health';
import { createSearchRouter } from './search';

export function createApiRouter(searchService: HotelSearchService): Router {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/search-hotels', createSearchRouter(searchService));

  return router;
}
