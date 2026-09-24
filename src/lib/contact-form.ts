import type { ContactInput } from "@/db/repos/contacts";
import { str, text } from "./forms";

export function contactFromForm(fd: FormData): ContactInput {
  return {
    name: str(fd, "name"),
    companyId: str(fd, "companyId"),
    role: str(fd, "role"),
    relationship: str(fd, "relationship"),
    email: str(fd, "email"),
    linkedinUrl: str(fd, "linkedinUrl"),
    lastContactedDate: str(fd, "lastContactedDate"),
    notes: text(fd, "notes"),
  };
}
