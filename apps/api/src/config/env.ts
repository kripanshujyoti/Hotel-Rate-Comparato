import path from 'node:path';
import dotenv from 'dotenv';
import type { SupplierBehaviorMode } from '@staysmart/shared';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

export interface SupplierEnvConfig {
  defaultMode: SupplierBehaviorMode;
  defaultDelayMs: number;
  defaultTimeoutMs: number;
  defaultFailCount: number;
}

export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigin: string;
  serviceName: string;
  serviceVersion: string;
  suppliers: {
    supplierA: SupplierEnvConfig;
    supplierB: SupplierEnvConfig;
  };
  temporal: {
    address: string;
    namespace: string;
    taskQueue: string;
  };
  supplierUrls: {
    supplierA: string;
    supplierB: string;
  };
}

function parseIntEnv(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function parseSupplierModeEnv(raw: string | undefined): SupplierBehaviorMode {
  if (
    raw === 'normal' ||
    raw === 'empty' ||
    raw === 'error' ||
    raw === 'timeout' ||
    raw === 'flaky'
  ) {
    return raw;
  }
  return 'normal';
}

function supplierConfig(prefix: 'SUPPLIER_A' | 'SUPPLIER_B'): SupplierEnvConfig {
  return {
    defaultMode: parseSupplierModeEnv(process.env[`${prefix}_MODE`]),
    defaultDelayMs: Math.max(0, parseIntEnv(process.env[`${prefix}_DELAY_MS`], 0)),
    // Longer than the workflow's five-second deadline, so "timeout" mode really times out.
    defaultTimeoutMs: Math.max(1, parseIntEnv(process.env[`${prefix}_TIMEOUT_MS`], 8000)),
    defaultFailCount: Math.max(0, parseIntEnv(process.env[`${prefix}_FAIL_COUNT`], 2)),
  };
}

const port = parseIntEnv(process.env.PORT, 4000);

export const env: AppConfig = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  serviceName: 'staysmart-api',
  serviceVersion: '1.0.0',
  suppliers: {
    supplierA: supplierConfig('SUPPLIER_A'),
    supplierB: supplierConfig('SUPPLIER_B'),
  },
  temporal: {
    address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233',
    namespace: process.env.TEMPORAL_NAMESPACE ?? 'default',
    taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? 'staysmart-hotel-rates',
  },
  supplierUrls: {
    supplierA: process.env.SUPPLIER_A_URL ?? `http://localhost:${port}/supplierA/hotels`,
    supplierB: process.env.SUPPLIER_B_URL ?? `http://localhost:${port}/supplierB/hotels`,
  },
};
