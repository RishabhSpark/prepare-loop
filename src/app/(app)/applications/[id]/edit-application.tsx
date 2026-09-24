"use client";

import { ActionForm } from "@/components/form/action-form";
import { DeleteButton } from "@/components/form/delete-button";
import { deleteApplicationAction, updateApplicationAction } from "../application-actions";
import {
  ApplicationFields,
  type ApplicationValues,
  type CompanyOption,
} from "../application-fields";

export function EditApplication({
  id,
  companies,
  values,
}: {
  id: string;
  companies: CompanyOption[];
  values: ApplicationValues;
}) {
  return (
    <>
      <ActionForm
        action={updateApplicationAction.bind(null, id)}
        submitLabel="Save"
        showSuccessMessage
      >
        <ApplicationFields companies={companies} values={values} />
      </ActionForm>
      <div className="mt-4 flex justify-end">
        <DeleteButton
          label="Delete application"
          confirmText="Delete this application, its stage history and interviews?"
          action={() => deleteApplicationAction(id)}
        >
          Delete application
        </DeleteButton>
      </div>
    </>
  );
}
