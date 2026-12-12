import { NativeConnection, Worker, type WorkerOptions } from '@temporalio/worker';
import { createSupplierActivities } from '../activities/supplierActivities';
import { env } from '../config/env';

export function workerOptions(activities: object, taskQueue: string): WorkerOptions {
  return {
    taskQueue,
    workflowsPath: require.resolve('../workflows'),
    activities,
    // Send heartbeats often enough that a cancellation reaches the activity quickly.
    maxHeartbeatThrottleInterval: '500 milliseconds',
  };
}

async function main(): Promise<void> {
  const connection = await NativeConnection.connect({ address: env.temporal.address });
  try {
    const worker = await Worker.create({
      ...workerOptions(
        createSupplierActivities({
          supplierAUrl: env.supplierUrls.supplierA,
          supplierBUrl: env.supplierUrls.supplierB,
        }),
        env.temporal.taskQueue,
      ),
      connection,
      namespace: env.temporal.namespace,
    });
    console.log(`[worker] polling task queue "${env.temporal.taskQueue}"`);
    await worker.run();
  } finally {
    await connection.close();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error('[worker] failed to start', err);
    process.exit(1);
  });
}
