/** Pause after the last event before a run reports completion, so the final event is rendered first. */
const COMPLETION_SETTLE_MS = 200;

/** Cancels every scheduled step, so a run that is unsubscribed never emits again. */
export const cancelTimers = (timers: readonly ReturnType<typeof setTimeout>[]): void => {
  for (const timer of timers) clearTimeout(timer);
};

export interface TimelineStep {
  readonly delayMs: number;
  readonly emit: () => void;
}

/**
 * Schedules each step after the cumulative delay of the steps before it, then calls `finish` with the
 * total duration once the timeline has played out. Timer handles are pushed into `timers` for cancellation.
 */
export const scheduleTimeline = (
  steps: readonly TimelineStep[],
  finish: (totalMs: number) => void,
  timers: ReturnType<typeof setTimeout>[],
): void => {
  const totalMs = steps.reduce((clock, step) => {
    const at = clock + step.delayMs;
    timers.push(setTimeout(step.emit, at));
    return at;
  }, 0);
  timers.push(setTimeout(() => finish(totalMs), totalMs + COMPLETION_SETTLE_MS));
};

/** One run at a time, like the server: `claim` fails while another run holds the slot. */
export const createRunSlot = () => {
  let active = false;
  return {
    claim: (): boolean => {
      if (active) return false;
      active = true;
      return true;
    },
    release: (): void => {
      active = false;
    },
  };
};

/**
 * Plays the steps on the timeline, releasing `slot` before `finish` runs. Returns a stop function that
 * cancels the pending steps and releases the slot if the run is unsubscribed early.
 */
export const playTimeline = (
  steps: readonly TimelineStep[],
  slot: ReturnType<typeof createRunSlot>,
  finish: (totalMs: number) => void,
): (() => void) => {
  const timers: ReturnType<typeof setTimeout>[] = [];
  scheduleTimeline(
    steps,
    (totalMs) => {
      slot.release();
      finish(totalMs);
    },
    timers,
  );
  return () => {
    cancelTimers(timers);
    slot.release();
  };
};

/** Returns a generator of run ids such as `prefix-1`, `prefix-2`, one counter per gateway. */
export const createRunIds = (prefix: string): (() => string) => {
  let counter = 0;
  return () => {
    counter += 1;
    return `${prefix}-${counter}`;
  };
};

/** Plays a run's timeline and returns the unsubscribe function, which also forgets the run. */
export const playRun = ({
  finish,
  pending,
  runId,
  slot,
  steps,
}: {
  steps: readonly TimelineStep[];
  slot: ReturnType<typeof createRunSlot>;
  pending: Map<string, unknown>;
  runId: string;
  finish: (totalMs: number) => void;
}): (() => void) => {
  const stop = playTimeline(steps, slot, finish);
  return () => {
    stop();
    pending.delete(runId);
  };
};

/** Claims the run slot, registers `entry` under a fresh run id, and resolves with that id. */
export const registerRun = <T>(
  slot: ReturnType<typeof createRunSlot>,
  nextRunId: () => string,
  pending: Map<string, T>,
  entry: T,
): Promise<{ runId: string }> => {
  if (!slot.claim()) return Promise.reject(new Error('RUN_IN_PROGRESS'));
  const runId = nextRunId();
  pending.set(runId, entry);
  return Promise.resolve({ runId });
};
