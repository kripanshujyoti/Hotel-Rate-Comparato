/** Runs the real mock supplier routes on a random port and records every request. */
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app';
import { env, type SupplierEnvConfig } from '../config/env';
import { resetFlakyAttempts } from '../suppliers';

export interface RecordedRequest {
  path: string;
  startedAt: number;
  endedAt?: number;
  /** True when the caller hung up before the supplier answered. */
  aborted: boolean;
}

const NORMAL: SupplierEnvConfig = {
  defaultMode: 'normal',
  defaultDelayMs: 0,
  defaultTimeoutMs: 8000,
  defaultFailCount: 2,
};

/** Changes how one mock supplier behaves for the current test. */
export function configureSupplier(
  supplier: 'supplierA' | 'supplierB',
  overrides: Partial<SupplierEnvConfig>,
): void {
  env.suppliers[supplier] = { ...NORMAL, ...overrides };
}

export function resetSuppliers(): void {
  configureSupplier('supplierA', {});
  configureSupplier('supplierB', {});
  resetFlakyAttempts();
}

export async function startSupplierServer() {
  const requests: RecordedRequest[] = [];
  const app = createApp();
  const server = http.createServer((req, res) => {
    const record: RecordedRequest = {
      path: new URL(req.url ?? '/', 'http://localhost').pathname,
      startedAt: Date.now(),
      aborted: false,
    };
    requests.push(record);
    res.on('close', () => {
      record.endedAt = Date.now();
      record.aborted = !res.writableFinished;
    });
    app(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    requests,
    config: {
      supplierAUrl: `${baseUrl}/supplierA/hotels`,
      supplierBUrl: `${baseUrl}/supplierB/hotels`,
    },
    requestsTo: (supplier: 'A' | 'B') =>
      requests.filter((r) => r.path === `/supplier${supplier}/hotels`),
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

export async function waitFor(condition: () => boolean, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting for a condition');
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
