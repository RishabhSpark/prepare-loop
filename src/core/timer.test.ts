import { describe, expect, it } from "vitest";
import {
  IDLE_TIMER,
  elapsedMinutes,
  elapsedMs,
  formatElapsed,
  parseTimerState,
  pauseTimer,
  startTimer,
} from "./timer";

describe("timer", () => {
  it("accumulates across pauses", () => {
    let t = startTimer(IDLE_TIMER, 1_000);
    expect(elapsedMs(t, 61_000)).toBe(60_000);
    t = pauseTimer(t, 61_000);
    expect(elapsedMs(t, 999_999)).toBe(60_000);
    t = startTimer(t, 100_000);
    expect(elapsedMs(t, 130_000)).toBe(90_000);
  });

  it("ignores double starts and pauses", () => {
    const running = startTimer(IDLE_TIMER, 1_000);
    expect(startTimer(running, 5_000)).toBe(running);
    expect(pauseTimer(IDLE_TIMER, 5_000)).toBe(IDLE_TIMER);
  });

  it("never goes negative if the clock moves backwards", () => {
    expect(elapsedMs(startTimer(IDLE_TIMER, 10_000), 5_000)).toBe(0);
  });

  it("rounds to whole minutes, with a 1-minute minimum", () => {
    expect(elapsedMinutes(0)).toBe(0);
    expect(elapsedMinutes(5_000)).toBe(1);
    expect(elapsedMinutes(89_000)).toBe(1);
    expect(elapsedMinutes(91_000)).toBe(2);
    expect(elapsedMinutes(25 * 60_000 + 10_000)).toBe(25);
  });

  it("formats elapsed time", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(65_400)).toBe("1:05");
    expect(formatElapsed(3_723_000)).toBe("1:02:03");
  });

  it("parses stored state defensively", () => {
    expect(parseTimerState(null)).toEqual(IDLE_TIMER);
    expect(parseTimerState("garbage")).toEqual(IDLE_TIMER);
    expect(parseTimerState('{"accumulatedMs":-5,"runningSince":"x"}')).toEqual(IDLE_TIMER);
    expect(parseTimerState('{"accumulatedMs":1000,"runningSince":42}')).toEqual({
      accumulatedMs: 1000,
      runningSince: 42,
    });
  });
});
