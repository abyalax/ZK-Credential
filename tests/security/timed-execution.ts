export interface TimedResult<T> {
  result: T;
  durationMs: number;
}

export const measureExecution = async <T>(execute: () => Promise<T>): Promise<TimedResult<T>> => {
  const started = performance.now();
  const result = await execute();

  return {
    result,
    durationMs: Math.round(performance.now() - started),
  };
};
