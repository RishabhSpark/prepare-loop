"use client";

import { useSyncExternalStore } from "react";
import { WEEKDAY_NAMES } from "@/core/dates";
import { Field } from "@/components/form/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

const subscribe = () => () => {};
const TIME_ZONES = Intl.supportedValuesOf("timeZone");

// Monday first reads more naturally; values stay indexed Sunday = 0.
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export type BasicValues = {
  timeZone: string | null;
  targetDate: string | null;
  minutesByWeekday: number[] | null;
  dailyNewProblemGoal: number | null;
};

function TimeZoneSelect({ value }: { value: string | null }) {
  const detected = useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "",
  );
  const initial = value ?? (detected || "UTC");
  const zones = TIME_ZONES.includes(initial) ? TIME_ZONES : [initial, ...TIME_ZONES];
  return (
    <NativeSelect
      className="w-full"
      id="timeZone"
      name="timeZone"
      key={initial}
      defaultValue={initial}
      required
    >
      {zones.map((tz) => (
        <option key={tz} value={tz}>
          {tz.replaceAll("_", " ")}
        </option>
      ))}
    </NativeSelect>
  );
}

export function BasicSettingsFields({ values }: { values: BasicValues }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Time zone" htmlFor="timeZone" hint="Decides when your day starts.">
          <TimeZoneSelect value={values.timeZone} />
        </Field>
        <Field
          label="Target date"
          htmlFor="targetDate"
          hint="When you want to be interview-ready. Optional."
        >
          <Input
            id="targetDate"
            name="targetDate"
            type="date"
            defaultValue={values.targetDate ?? ""}
          />
        </Field>
        <Field
          label="New problems per day"
          htmlFor="dailyNewProblemGoal"
          hint="How many new problems to plan each day."
        >
          <Input
            id="dailyNewProblemGoal"
            name="dailyNewProblemGoal"
            type="number"
            min={0}
            max={50}
            required
            defaultValue={values.dailyNewProblemGoal ?? ""}
          />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Hours available per day</legend>
        <p className="text-muted-foreground text-xs">
          The daily planner fills this much time. Use 0 for days off; decimals like 1.5 work.
        </p>
        <div className="mt-1 grid grid-cols-2 gap-3 sm:grid-cols-7">
          {DISPLAY_ORDER.map((day) => {
            const minutes = values.minutesByWeekday?.[day];
            return (
              <Field key={day} label={WEEKDAY_NAMES[day]!.slice(0, 3)} htmlFor={`hours-${day}`}>
                <Input
                  id={`hours-${day}`}
                  name={`hours-${day}`}
                  type="number"
                  min={0}
                  max={24}
                  step={0.25}
                  required
                  defaultValue={minutes === undefined ? "" : minutes / 60}
                  aria-label={`Hours on ${WEEKDAY_NAMES[day]}`}
                />
              </Field>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
