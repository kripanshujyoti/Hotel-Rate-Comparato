import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { CancelSearchResponse, SearchHotelsResponse } from '@staysmart/shared';
import { ValidationError } from '../errors';
import type { HotelSearchService } from '../temporal/searchService';
import { parseSearchParams } from '../validation/search';

/** Only IDs of this shape are accepted, so the API cannot touch unrelated workflows. */
const WORKFLOW_ID_REGEX = /^hotel-search-[A-Za-z0-9-]{8,64}$/;

function assertWorkflowId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !WORKFLOW_ID_REGEX.test(value)) {
    throw new ValidationError('Invalid workflow ID.', {
      workflowId: 'workflowId must look like hotel-search-<8 to 64 letters, digits or dashes>.',
    });
  }
}

export function createSearchRouter(searchService: HotelSearchService): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    // Set when the browser goes away before we have answered.
    let clientGone = false;
    let workflowId = '';
    let started = false;

    const cancelAbandonedSearch = () => {
      searchService.cancel(workflowId).catch((err: unknown) => {
        console.warn('[search] could not cancel abandoned search', workflowId, err);
      });
    };
    res.on('close', () => {
      if (!res.writableEnded) {
        clientGone = true;
        if (started) {
          cancelAbandonedSearch();
        }
      }
    });

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const details: Record<string, string> = {};
      const params = parseSearchParams(body, details);
      if (Object.keys(details).length > 0) {
        throw new ValidationError('Invalid hotel search parameters.', details);
      }
      if (body.workflowId !== undefined) {
        assertWorkflowId(body.workflowId);
        workflowId = body.workflowId;
      } else {
        workflowId = `hotel-search-${randomUUID()}`;
      }

      const search = await searchService.start(workflowId, params);
      started = true;
      // The browser may have left while the workflow was still starting.
      if (clientGone) {
        cancelAbandonedSearch();
      }

      const result = await search.result();
      if (!clientGone) {
        const payload: SearchHotelsResponse = { workflowId, ...params, ...result };
        res.status(200).json(payload);
      }
    } catch (err) {
      if (!clientGone) {
        next(err);
      }
    }
  });

  router.post('/:workflowId/cancel', async (req, res, next) => {
    try {
      const { workflowId } = req.params;
      assertWorkflowId(workflowId);
      await searchService.cancel(workflowId);
      const payload: CancelSearchResponse = { workflowId, status: 'CANCELLATION_REQUESTED' };
      res.status(202).json(payload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
