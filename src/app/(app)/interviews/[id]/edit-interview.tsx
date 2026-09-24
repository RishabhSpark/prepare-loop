"use client";

import { ActionForm } from "@/components/form/action-form";
import { DeleteButton } from "@/components/form/delete-button";
import type { PatternOption } from "@/components/dsa/pattern-picker";
import { deleteInterviewAction, updateInterviewAction } from "../actions";
import { InterviewFields, type ApplicationOption, type InterviewValues } from "../interview-fields";

export function EditInterview(props: {
  id: string;
  applications: ApplicationOption[];
  patterns: PatternOption[];
  values: InterviewValues;
  today: string;
}) {
  return (
    <>
      <ActionForm
        action={updateInterviewAction.bind(null, props.id)}
        submitLabel="Save"
        showSuccessMessage
      >
        <InterviewFields
          applications={props.applications}
          patterns={props.patterns}
          values={props.values}
          today={props.today}
        />
      </ActionForm>
      <div className="mt-4 flex justify-end">
        <DeleteButton
          label="Delete interview"
          confirmText="Delete this interview and its checklist?"
          action={() => deleteInterviewAction(props.id)}
        >
          Delete interview
        </DeleteButton>
      </div>
    </>
  );
}
