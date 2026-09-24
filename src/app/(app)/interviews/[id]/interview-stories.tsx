"use client";

import Link from "next/link";
import { ActionForm } from "@/components/form/action-form";
import { PatternPicker } from "@/components/dsa/pattern-picker";
import { setInterviewStoriesAction } from "../../stories/actions";

export function InterviewStories({
  interviewId,
  stories,
  selected,
}: {
  interviewId: string;
  stories: { id: string; name: string }[];
  selected: string[];
}) {
  return (
    <ActionForm
      action={setInterviewStoriesAction.bind(null, interviewId)}
      submitLabel="Save stories"
      showSuccessMessage
    >
      <PatternPicker
        patterns={stories}
        defaultSelected={selected}
        name="storyIds"
        label="Stories"
        empty={
          <>
            No stories yet — add some in{" "}
            <Link href="/stories" className="underline">
              Stories
            </Link>
            .
          </>
        }
      />
    </ActionForm>
  );
}
