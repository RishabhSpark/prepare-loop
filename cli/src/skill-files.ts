/** The skill's files as text (bundled by tsup; loaded lazily so tooling needn't read .md). */
import skillMd from "../../skills/offer-loop/SKILL.md";
import commandsAccount from "../../skills/offer-loop/references/commands-account.md";
import commandsDsa from "../../skills/offer-loop/references/commands-dsa.md";
import commandsJobSearch from "../../skills/offer-loop/references/commands-job-search.md";
import commandsSettings from "../../skills/offer-loop/references/commands-settings.md";
import commandsSystemDesign from "../../skills/offer-loop/references/commands-system-design.md";
import commandsToday from "../../skills/offer-loop/references/commands-today.md";
import dataModel from "../../skills/offer-loop/references/data-model.md";
import troubleshooting from "../../skills/offer-loop/references/troubleshooting.md";
import workflows from "../../skills/offer-loop/references/workflows.md";

export const SKILL_FILES: Record<string, string> = {
  "SKILL.md": skillMd,
  "references/commands-account.md": commandsAccount,
  "references/commands-today.md": commandsToday,
  "references/commands-dsa.md": commandsDsa,
  "references/commands-system-design.md": commandsSystemDesign,
  "references/commands-job-search.md": commandsJobSearch,
  "references/commands-settings.md": commandsSettings,
  "references/data-model.md": dataModel,
  "references/workflows.md": workflows,
  "references/troubleshooting.md": troubleshooting,
};
