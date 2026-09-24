"use client";

import { useEffect, useRef } from "react";
import { FormMessage } from "@/components/form/field";
import { PatternPicker, type PatternOption } from "@/components/dsa/pattern-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { DIFFICULTIES } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import { useHotkey } from "@/hooks/use-hotkey";
import { DIFFICULTY_LABELS } from "@/lib/problem-form";
import { createProblemAction } from "./actions";

export function QuickAdd({
  patterns,
  autoFocus,
  activePatternId,
}: {
  patterns: PatternOption[];
  autoFocus: boolean;
  /** The pattern the list is filtered by, if any; new problems start tagged with it. */
  activePatternId?: string;
}) {
  const { state, pending, onSubmit, formRef } = useFormAction(createProblemAction);
  const titleRef = useRef<HTMLInputElement>(null);
  useHotkey("n", () => titleRef.current?.focus());

  // After a successful add, clear title and link but keep difficulty and patterns, so adding
  // several problems from the same pattern is quick.
  useEffect(() => {
    if (!state?.ok || !formRef.current) return;
    for (const name of ["title", "url"]) {
      const input = formRef.current.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.value = "";
    }
    titleRef.current?.focus();
  }, [state, formRef]);

  return (
    <Card className="py-4">
      <CardContent className="px-4">
        <form
          ref={formRef}
          onSubmit={onSubmit}
          className="flex flex-col gap-3"
          aria-label="Quick add problem"
        >
          <div className="flex flex-col gap-2 md:flex-row">
            <Input
              ref={titleRef}
              name="title"
              placeholder="Problem title  (press N)"
              aria-label="Title"
              required
              autoFocus={autoFocus}
              className="md:flex-[2]"
            />
            <Input
              name="url"
              type="url"
              placeholder="Link (optional)"
              aria-label="Link"
              className="md:flex-[2]"
            />
            <div className="md:w-36">
              <NativeSelect
                className="w-full"
                name="difficulty"
                aria-label="Difficulty"
                defaultValue="medium"
                required
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={pending}>
              Add
            </Button>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-xs">Patterns for the new problem</span>
            <PatternPicker
              key={activePatternId ?? ""}
              patterns={patterns}
              defaultSelected={activePatternId ? [activePatternId] : []}
            />
          </div>
          <FormMessage state={state} />
        </form>
      </CardContent>
    </Card>
  );
}
