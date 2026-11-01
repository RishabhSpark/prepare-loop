"use client";

import { Pause, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  IDLE_TIMER,
  elapsedMinutes,
  elapsedMs,
  formatElapsed,
  parseTimerState,
  pauseTimer,
  startTimer,
  type TimerState,
} from "@/core/timer";

const storageKey = (problemId: string) => `prepare-loop:timer:${problemId}`;

function load(problemId: string): TimerState {
  try {
    return parseTimerState(window.localStorage.getItem(storageKey(problemId)));
  } catch {
    return IDLE_TIMER;
  }
}

function save(problemId: string, state: TimerState) {
  try {
    if (state.accumulatedMs === 0 && state.runningSince === null) {
      window.localStorage.removeItem(storageKey(problemId));
    } else {
      window.localStorage.setItem(storageKey(problemId), JSON.stringify(state));
    }
  } catch {
    // Storage unavailable (private mode etc.) — the timer still works for this page view.
  }
}

/**
 * Attempt stopwatch. Rendered client-only (it reads localStorage), so it survives page
 * refreshes. `resetSignal` changing resets it (e.g. after the attempt is logged).
 */
export default function AttemptTimer({
  problemId,
  onStop,
  resetSignal,
}: {
  problemId: string;
  onStop: (minutes: number) => void;
  resetSignal: unknown;
}) {
  const [timer, setTimerState] = useState<TimerState>(() => load(problemId));
  const [now, setNow] = useState(() => Date.now());
  const [lastReset, setLastReset] = useState(resetSignal);

  function setTimer(next: TimerState) {
    setTimerState(next);
    save(problemId, next);
  }

  if (resetSignal !== lastReset) {
    setLastReset(resetSignal);
    setTimerState(IDLE_TIMER);
    save(problemId, IDLE_TIMER);
  }

  const running = timer.runningSince !== null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const ms = elapsedMs(timer, running ? now : 0);
  const started = running || timer.accumulatedMs > 0;

  return (
    <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2">
      <span className="font-mono text-2xl tabular-nums" aria-live="off" aria-label="Elapsed time">
        {formatElapsed(ms)}
      </span>
      <div className="ml-auto flex gap-1">
        {running ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTimer(pauseTimer(timer, Date.now()))}
          >
            <Pause /> Pause
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const t = Date.now();
              setNow(t);
              setTimer(startTimer(timer, t));
            }}
          >
            <Play /> {started ? "Resume" : "Start attempt"}
          </Button>
        )}
        {started && (
          <>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const t = Date.now();
                const paused = pauseTimer(timer, t);
                setTimer(paused);
                onStop(elapsedMinutes(elapsedMs(paused, t)));
              }}
            >
              <Square /> Stop
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Reset timer"
              onClick={() => setTimer(IDLE_TIMER)}
            >
              <RotateCcw />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
