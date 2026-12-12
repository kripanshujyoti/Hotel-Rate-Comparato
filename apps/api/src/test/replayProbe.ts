/** Workflow interceptor that reports what the workflow returned or threw during a replay. */
import { proxySinks, type Sinks, type WorkflowInterceptorsFactory } from '@temporalio/workflow';

export interface ProbeSinks extends Sinks {
  probe: { report(outcome: string): void };
}

const { probe } = proxySinks<ProbeSinks>();

export const interceptors: WorkflowInterceptorsFactory = () => ({
  inbound: [
    {
      async execute(input, next) {
        try {
          const result = await next(input);
          probe.report(JSON.stringify({ result }));
          return result;
        } catch (err) {
          const { name, type, message } = err as Error & { type?: string };
          probe.report(JSON.stringify({ error: { name, type, message } }));
          throw err;
        }
      },
    },
  ],
});
