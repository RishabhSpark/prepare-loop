import type { CompanyTier } from "@/core/domain";
import type { CompanyInput } from "@/db/repos/companies";
import { num, str, text } from "./forms";

export function companyFromForm(fd: FormData): CompanyInput {
  return {
    name: str(fd, "name"),
    tier: (num(fd, "tier") ?? Number.NaN) as CompanyTier,
    website: str(fd, "website"),
    notes: text(fd, "notes"),
  };
}
