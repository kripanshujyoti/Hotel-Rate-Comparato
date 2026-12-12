/**
 * Runs the real workflow code in Temporal's sandbox against hand-written event histories, using
 * the SDK's replayer. No Temporal server is needed. Replay fails with a nondeterminism error if
 * the commands the workflow issues (schedule, timer, cancel, complete) do not match the history.
 *
 * The histories are written by hand, so these tests check the workflow's decisions, not the
 * server's behaviour. temporal/__tests__ covers that against a real server.
 */
import { Worker } from '@temporalio/worker';
import type { HotelComparisonResult, SupplierHotel, SupplierName } from '@staysmart/shared';

jest.setTimeout(60_000);

type Attributes = Record<string, unknown>;

const payload = (value: unknown) => ({
  metadata: { encoding: Buffer.from('json/plain').toString('base64') },
  data: Buffer.from(JSON.stringify(value)).toString('base64'),
});

/** Builds an event history in the JSON form that `temporal workflow show -o json` produces. */
class HistoryBuilder {
  private readonly events: Attributes[] = [];
  private seconds = 0;

  private add(type: string, key: string, attributes: Attributes): string {
    const eventId = String(this.events.length + 1);
    this.events.push({
      eventId,
      eventType: `EVENT_TYPE_${type}`,
      eventTime: new Date(Date.UTC(2026, 0, 1, 0, 0, this.seconds)).toISOString(),
      [key]: attributes,
    });
    return eventId;
  }

  start(city: string) {
    this.add('WORKFLOW_EXECUTION_STARTED', 'workflowExecutionStartedEventAttributes', {
      workflowType: { name: 'hotelComparisonWorkflow' },
      taskQueue: { name: 'replay' },
      workflowExecutionTimeout: '30s',
      workflowRunTimeout: '30s',
      workflowTaskTimeout: '10s',
      attempt: 1,
      input: { payloads: [payload({ city, checkIn: '2026-12-20', checkOut: '2026-12-25' })] },
      originalExecutionRunId: '00000000-0000-0000-0000-000000000001',
      firstExecutionRunId: '00000000-0000-0000-0000-000000000001',
    });
    return this;
  }

  workflowTask() {
    const scheduledEventId = this.add(
      'WORKFLOW_TASK_SCHEDULED',
      'workflowTaskScheduledEventAttributes',
      { taskQueue: { name: 'replay' } },
    );
    const startedEventId = this.add('WORKFLOW_TASK_STARTED', 'workflowTaskStartedEventAttributes', {
      scheduledEventId,
    });
    this.add('WORKFLOW_TASK_COMPLETED', 'workflowTaskCompletedEventAttributes', {
      scheduledEventId,
      startedEventId,
      // SDK flag 1: cancel the deadline timer once its activity finishes.
      sdkMetadata: { langUsedFlags: [1] },
    });
    return this;
  }

  /** The first commands of the workflow: a deadline timer and an activity per supplier. */
  private readonly scheduled: Record<string, string> = {};
  private readonly timers: Record<string, string> = {};

  bothSuppliersScheduled() {
    for (const [seq, name] of [
      ['1', 'fetchSupplierAHotels'],
      ['2', 'fetchSupplierBHotels'],
    ] as const) {
      this.timers[seq] = this.add('TIMER_STARTED', 'timerStartedEventAttributes', {
        timerId: seq,
        startToFireTimeout: '5s',
      });
      this.scheduled[seq] = this.add(
        'ACTIVITY_TASK_SCHEDULED',
        'activityTaskScheduledEventAttributes',
        { activityId: seq, activityType: { name }, taskQueue: { name: 'replay' } },
      );
    }
    return this;
  }

  private activityStarted(seq: '1' | '2') {
    return this.add('ACTIVITY_TASK_STARTED', 'activityTaskStartedEventAttributes', {
      scheduledEventId: this.scheduled[seq],
    });
  }

  completed(seq: '1' | '2', hotels: SupplierHotel[]) {
    const startedEventId = this.activityStarted(seq);
    this.add('ACTIVITY_TASK_COMPLETED', 'activityTaskCompletedEventAttributes', {
      scheduledEventId: this.scheduled[seq],
      startedEventId,
      result: { payloads: [payload(hotels)] },
    });
    return this;
  }

  failed(seq: '1' | '2') {
    const startedEventId = this.activityStarted(seq);
    this.add('ACTIVITY_TASK_FAILED', 'activityTaskFailedEventAttributes', {
      scheduledEventId: this.scheduled[seq],
      startedEventId,
      failure: { message: 'HTTP 500', applicationFailureInfo: { type: 'SupplierUnavailable' } },
      retryState: 'RETRY_STATE_MAXIMUM_ATTEMPTS_REACHED',
    });
    return this;
  }

  timerCanceled(timerId: '1' | '2') {
    this.add('TIMER_CANCELED', 'timerCanceledEventAttributes', {
      timerId,
      startedEventId: this.timers[timerId],
    });
    return this;
  }

  timerFired(timerId: '1' | '2') {
    this.seconds += 5;
    this.add('TIMER_FIRED', 'timerFiredEventAttributes', {
      timerId,
      startedEventId: this.timers[timerId],
    });
    return this;
  }

  activityCancelRequested(seq: '1' | '2') {
    this.add('ACTIVITY_TASK_CANCEL_REQUESTED', 'activityTaskCancelRequestedEventAttributes', {
      scheduledEventId: this.scheduled[seq],
    });
    return this;
  }

  activityCanceled(seq: '1' | '2') {
    const startedEventId = this.activityStarted(seq);
    this.add('ACTIVITY_TASK_CANCELED', 'activityTaskCanceledEventAttributes', {
      scheduledEventId: this.scheduled[seq],
      startedEventId,
    });
    return this;
  }

  userCancels() {
    this.add(
      'WORKFLOW_EXECUTION_CANCEL_REQUESTED',
      'workflowExecutionCancelRequestedEventAttributes',
      { cause: 'user' },
    );
    return this;
  }

  workflowCompleted() {
    this.add('WORKFLOW_EXECUTION_COMPLETED', 'workflowExecutionCompletedEventAttributes', {});
    return this;
  }

  workflowFailed() {
    this.add('WORKFLOW_EXECUTION_FAILED', 'workflowExecutionFailedEventAttributes', {
      failure: { message: 'failed' },
    });
    return this;
  }

  workflowCanceled() {
    this.add('WORKFLOW_EXECUTION_CANCELED', 'workflowExecutionCanceledEventAttributes', {});
    return this;
  }

  build() {
    return { events: this.events };
  }
}

const hotel = (supplier: SupplierName, price: number): SupplierHotel => ({
  hotelId: 'H101',
  name: 'Grand Palace Hotel',
  city: 'Delhi',
  price,
  supplier,
});

async function replay(history: HistoryBuilder) {
  let outcome: {
    result?: HotelComparisonResult;
    error?: { name: string; type?: string; message: string };
  } = {};
  await Worker.runReplayHistory(
    {
      workflowsPath: require.resolve('..'),
      interceptors: { workflowModules: [require.resolve('../../test/replayProbe')] },
      sinks: {
        probe: {
          report: {
            fn: (_info: unknown, json: string) => (outcome = JSON.parse(json)),
            callDuringReplay: true,
          },
        },
      },
    },
    history.build(),
    'hotel-search-replay',
  );
  return outcome;
}

const started = () => new HistoryBuilder().start('Delhi').workflowTask().bothSuppliersScheduled();

describe('hotelComparisonWorkflow (replayed without a server)', () => {
  it('schedules both suppliers in the first task and returns the cheaper hotel', async () => {
    const history = started()
      .completed('1', [hotel('Supplier A', 4500)])
      .workflowTask()
      .timerCanceled('1')
      .completed('2', [hotel('Supplier B', 4800)])
      .workflowTask()
      .timerCanceled('2')
      .workflowCompleted();

    const { result } = await replay(history);
    expect(result?.hotel).toEqual(hotel('Supplier A', 4500));
  });

  it('uses Supplier B when Supplier A has failed all its retries', async () => {
    const history = started()
      .failed('1')
      .workflowTask()
      .timerCanceled('1')
      .completed('2', [hotel('Supplier B', 4800)])
      .workflowTask()
      .timerCanceled('2')
      .workflowCompleted();

    const { result } = await replay(history);
    expect(result?.hotel?.supplier).toBe('Supplier B');
    expect(result?.suppliers[0]).toEqual({ supplier: 'Supplier A', status: 'failed' });
  });

  it('fails with AllSuppliersFailed when both suppliers fail', async () => {
    const history = started()
      .failed('1')
      .workflowTask()
      .timerCanceled('1')
      .failed('2')
      .workflowTask()
      .timerCanceled('2')
      .workflowFailed();

    const { error } = await replay(history);
    expect(error?.type).toBe('AllSuppliersFailed');
  });

  it('requests cancellation of a supplier when its five-second timer fires', async () => {
    const history = started()
      .completed('2', [hotel('Supplier B', 4800)])
      .workflowTask()
      .timerCanceled('2')
      .timerFired('1')
      .workflowTask()
      .activityCancelRequested('1')
      .activityCanceled('1')
      .workflowTask()
      .workflowCompleted();

    const { result } = await replay(history);
    expect(result?.hotel?.supplier).toBe('Supplier B');
    expect(result?.suppliers[0]).toEqual({ supplier: 'Supplier A', status: 'timed_out' });
  });

  it('cancels both suppliers and ends as cancelled when the user cancels', async () => {
    const history = started()
      .userCancels()
      .workflowTask()
      .activityCancelRequested('1')
      .activityCancelRequested('2')
      .timerCanceled('1')
      .timerCanceled('2')
      .activityCanceled('1')
      .activityCanceled('2')
      .workflowTask()
      .workflowCanceled();

    const { error, result } = await replay(history);
    expect(result).toBeUndefined();
    expect(error?.name).toBe('CancelledFailure');
  });

  it('detects a history that does not match the code (guards the other tests)', async () => {
    const wrong = started()
      .completed('1', [hotel('Supplier A', 4500)])
      .workflowTask()
      .workflowFailed();

    await expect(replay(wrong)).rejects.toThrow(/nondeterminism/i);
  });
});
