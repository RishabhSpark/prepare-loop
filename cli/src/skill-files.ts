/** The skill's files as text (bundled by tsup; loaded lazily so tooling needn't read .md). */
import skillMd from "../../skills/prepare-loop/SKILL.md";
import commandsAccount from "../../skills/prepare-loop/references/commands-account.md";
import commandsDsa from "../../skills/prepare-loop/references/commands-dsa.md";
import commandsJobSearch from "../../skills/prepare-loop/references/commands-job-search.md";
import commandsSettings from "../../skills/prepare-loop/references/commands-settings.md";
import commandsSystemDesign from "../../skills/prepare-loop/references/commands-system-design.md";
import commandsToday from "../../skills/prepare-loop/references/commands-today.md";
import dataModel from "../../skills/prepare-loop/references/data-model.md";
import troubleshooting from "../../skills/prepare-loop/references/troubleshooting.md";
import workflows from "../../skills/prepare-loop/references/workflows.md";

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
