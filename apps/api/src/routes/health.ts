import { Router } from 'express';
import type { HealthCheckResponse } from '@staysmart/shared';
import { env } from '../config/env';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const payload: HealthCheckResponse = {
    status: 'ok',
    service: env.serviceName,
    version: env.serviceVersion,
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  };

  res.status(200).json(payload);
});
