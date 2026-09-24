"use client";

import { Mail, Pencil, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionForm } from "@/components/form/action-form";
import { DeleteButton } from "@/components/form/delete-button";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { CompanyOption } from "./application-fields";
import {
  createContactAction,
  deleteContactAction,
  markContactedAction,
  updateContactAction,
} from "./contact-actions";

export type ContactRow = {
  id: string;
  name: string;
  companyId: string | null;
  companyName: string | null;
  role: string;
  relationship: string;
  email: string | null;
  linkedinUrl: string | null;
  lastContactedDate: string | null;
  notes: string;
};

function ContactFields({
  contact,
  companies,
  defaultCompanyId,
}: {
  contact?: ContactRow;
  companies: CompanyOption[];
  defaultCompanyId?: string;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="contact-name">
          <Input id="contact-name" name="name" required autoFocus defaultValue={contact?.name} />
        </Field>
        <Field label="Company" htmlFor="contact-company">
          <NativeSelect
            className="w-full"
            id="contact-company"
            name="companyId"
            defaultValue={contact?.companyId ?? defaultCompanyId ?? ""}
          >
            <option value="">No company</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Role" htmlFor="contact-role" hint="e.g. Recruiter, Engineering manager">
          <Input id="contact-role" name="role" defaultValue={contact?.role} />
        </Field>
        <Field label="Relationship" htmlFor="contact-relationship" hint="e.g. Former colleague">
          <Input
            id="contact-relationship"
            name="relationship"
            defaultValue={contact?.relationship}
          />
        </Field>
        <Field label="Email" htmlFor="contact-email">
          <Input id="contact-email" name="email" type="email" defaultValue={contact?.email ?? ""} />
        </Field>
        <Field label="LinkedIn" htmlFor="contact-linkedin">
          <Input
            id="contact-linkedin"
            name="linkedinUrl"
            type="url"
            placeholder="https://www.linkedin.com/in/…"
            defaultValue={contact?.linkedinUrl ?? ""}
          />
        </Field>
        <Field label="Last contacted" htmlFor="contact-last">
          <Input
            id="contact-last"
            name="lastContactedDate"
            type="date"
            defaultValue={contact?.lastContactedDate ?? ""}
          />
        </Field>
      </div>
      <Field label="Notes" htmlFor="contact-notes">
        <Textarea id="contact-notes" name="notes" rows={3} defaultValue={contact?.notes} />
      </Field>
    </>
  );
}

function ContactedButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await markContactedAction(id);
          if (res?.error) toast.error(res.error);
          else if (res?.message) toast.success(res.message);
        })
      }
    >
      Contacted today
    </Button>
  );
}

export function Contacts({
  contacts,
  companies,
  defaultCompanyId,
  compact = false,
}: {
  contacts: ContactRow[];
  companies: CompanyOption[];
  /** Pre-selects this company for new contacts (used on an application page). */
  defaultCompanyId?: string;
  compact?: boolean;
}) {
  const [editing, setEditing] = useState<ContactRow | "new" | null>(null);
  const close = () => setEditing(null);

  return (
    <>
      <div className={compact ? "mb-2 flex justify-end" : "mb-3 flex justify-end"}>
        <Button
          size={compact ? "sm" : "default"}
          variant={compact ? "outline" : "default"}
          onClick={() => setEditing("new")}
        >
          <Plus /> Add contact
        </Button>
      </div>
      {contacts.length === 0 ? (
        <p className="text-muted-foreground py-4 text-center text-sm">
          No contacts yet. Keep track of recruiters, referrers and interviewers here.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {contacts.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-3 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.name}</span>
                  {c.role && <span className="text-muted-foreground text-sm">{c.role}</span>}
                  {c.companyName && !compact && <Badge variant="outline">{c.companyName}</Badge>}
                </div>
                <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 text-xs">
                  {c.relationship && <span>{c.relationship}</span>}
                  <span>Last contacted {c.lastContactedDate ?? "never"}</span>
                  {c.email && (
                    <a
                      href={`mailto:${c.email}`}
                      className="inline-flex items-center gap-1 underline"
                    >
                      <Mail className="size-3" /> {c.email}
                    </a>
                  )}
                  {c.linkedinUrl && (
                    <a
                      href={c.linkedinUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="underline"
                    >
                      LinkedIn
                    </a>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <ContactedButton id={c.id} />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => setEditing(c)}
                >
                  <Pencil />
                </Button>
                <DeleteButton
                  label={`Delete ${c.name}`}
                  confirmText={`Delete ${c.name}?`}
                  action={() => deleteContactAction(c.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        open={editing !== null}
        onClose={close}
        title={editing === "new" ? "Add contact" : "Edit contact"}
        wide
      >
        {editing && (
          <ActionForm
            key={editing === "new" ? "new" : editing.id}
            action={
              editing === "new" ? createContactAction : updateContactAction.bind(null, editing.id)
            }
            onSuccess={close}
            submitLabel={editing === "new" ? "Add contact" : "Save"}
          >
            <ContactFields
              contact={editing === "new" ? undefined : editing}
              companies={companies}
              defaultCompanyId={defaultCompanyId}
            />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
