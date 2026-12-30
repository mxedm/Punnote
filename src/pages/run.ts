/** One go through a set in Play. Times are milliseconds; bits are tracked by their setlist item id. */
export interface Run {
  /** When the clock was last started, or null while it is paused. */
  startedAt: number | null;
  /** Time on the clock before that. */
  before: number;
  current: number;
  /** What the clock read when the current item began. */
  mark: number;
  times: Record<number, number>;
}

/** Anything shorter was tapped past, not performed. */
export const SKIPPED_UNDER = 5;

const LEFT_RUNNING = 3 * 60 * 60 * 1000;

export const newRun = (first: number): Run => ({ startedAt: null, before: 0, current: first, mark: 0, times: {} });

export const elapsed = (run: Run, now: number): number =>
  run.before + (run.startedAt === null ? 0 : Math.max(0, now - run.startedAt));

/** Credits the time since the last change to the current item, then moves to another. */
export const moveTo = (run: Run, item: number, now: number): Run => {
  const mark = elapsed(run, now);
  return {
    ...run,
    current: item,
    mark,
    times: { ...run.times, [run.current]: (run.times[run.current] ?? 0) + mark - run.mark },
  };
};

export const start = (run: Run, now: number): Run => run.startedAt === null ? { ...run, startedAt: now } : run;

export const stop = (run: Run, now: number): Run => ({ ...run, before: elapsed(run, now), startedAt: null });

export const secondsOn = (run: Run, item: number): number => Math.round((run.times[item] ?? 0) / 1000);

/**
 * Picks a run back up after the app was closed or the phone reloaded it. A clock left going for hours
 * was forgotten, so it goes back to when the last item began.
 */
export const resume = (run: Run, items: number[], now: number): Run | null => {
  if (!items.includes(run.current)) return null;
  if (run.startedAt !== null && now - run.startedAt > LEFT_RUNNING) {
    return { ...run, startedAt: null, before: run.mark };
  }
  return run;
};
