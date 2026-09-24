import type { ApplicationSource, ApplicationStage, CompanyTier } from "@/core/domain";
import type { ApplicationInput } from "@/db/repos/applications";
import type { CompanyInput } from "@/db/repos/companies";
import { num, str, text } from "./forms";

export const NEW_COMPANY = "__new__";

export function applicationFromForm(fd: FormData): {
  input: ApplicationInput;
  newCompany?: CompanyInput;
} {
  const companyId = str(fd, "companyId");
  const input: ApplicationInput = {
    companyId: companyId === NEW_COMPANY ? "" : companyId,
    role: str(fd, "role"),
    source: str(fd, "source") as ApplicationSource,
    stage: str(fd, "stage") as ApplicationStage,
    appliedDate: str(fd, "appliedDate"),
    nextFollowUpDate: str(fd, "nextFollowUpDate"),
    jobUrl: str(fd, "jobUrl"),
    notes: text(fd, "notes"),
  };
  if (companyId !== NEW_COMPANY) return { input };
  return {
    input,
    newCompany: {
      name: str(fd, "newCompanyName"),
      tier: (num(fd, "newCompanyTier") ?? Number.NaN) as CompanyTier,
    },
  };
}
