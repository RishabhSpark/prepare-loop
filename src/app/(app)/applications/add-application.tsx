"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/form/action-form";
import { FormDialog } from "@/components/form/form-dialog";
import { Button } from "@/components/ui/button";
import { createApplicationAction } from "./application-actions";
import { ApplicationFields, type CompanyOption } from "./application-fields";

export function AddApplication({ companies }: { companies: CompanyOption[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Add application
      </Button>
      <FormDialog open={open} onClose={close} title="Add application" wide>
        {open && (
          <ActionForm action={createApplicationAction} onSuccess={close} submitLabel="Add">
            <ApplicationFields companies={companies} />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
