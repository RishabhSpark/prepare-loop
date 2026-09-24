import type { ProposedChange } from "@/core/email";
import { STAGE_LABELS } from "@/core/pipeline";

/** Human-readable description of a proposed change. */
export function describeChange(p: ProposedChange): string {
  if (p.kind === "create_application") {
    const role = p.role ? `, ${p.role}` : "";
    const company = p.companyId ? p.companyName : `${p.companyName} (new company)`;
    return p.stage === "wishlist"
      ? `Add to wishlist: ${company}${role}`
      : `Create application: ${company}${role}, ${STAGE_LABELS[p.stage]} on ${p.date}`;
  }
  return `Move ${p.companyName} — ${p.role} from ${STAGE_LABELS[p.fromStage]} to ${STAGE_LABELS[p.toStage]}`;
}
