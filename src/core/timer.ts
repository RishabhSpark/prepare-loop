/** Start/pause/resume stopwatch state. Times are epoch milliseconds passed in by the caller. */
export type TimerState = { accumulatedMs: number; runningSince: number | null };

export const IDLE_TIMER: TimerState = { accumulatedMs: 0, runningSince: null };

export function startTimer(state: TimerState, now: number): TimerState {
  return state.runningSince === null ? { ...state, runningSince: now } : state;
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.runningSince === null) return state;
  return { accumulatedMs: elapsedMs(state, now), runningSince: null };
}

export function elapsedMs(state: TimerState, now: number): number {
  const running = state.runningSince === null ? 0 : Math.max(0, now - state.runningSince);
  return state.accumulatedMs + running;
}

/** Whole minutes to record for an attempt; any time at all counts as at least 1 minute. */
export function elapsedMinutes(ms: number): number {
  if (ms <= 0) return 0;
  return Math.max(1, Math.round(ms / 60_000));
}

/** "4:05", or "1:02:03" past an hour. */
export function formatElapsed(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Parses stored timer state, falling back to idle on anything unexpected. */
export function parseTimerState(raw: string | null): TimerState {
  if (!raw) return IDLE_TIMER;
  try {
    const v = JSON.parse(raw) as Partial<TimerState>;
    const acc = typeof v.accumulatedMs === "number" && v.accumulatedMs >= 0 ? v.accumulatedMs : 0;
    const since = typeof v.runningSince === "number" ? v.runningSince : null;
    return { accumulatedMs: acc, runningSince: since };
  } catch {
    return IDLE_TIMER;
  }
}
