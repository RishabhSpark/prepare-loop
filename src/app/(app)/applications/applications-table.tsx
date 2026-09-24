import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ApplicationWithCompany } from "@/db/repos/applications";
import { SOURCE_LABELS, STAGE_LABELS } from "@/lib/pipeline-labels";

export function ApplicationsTable({
  applications,
  today,
}: {
  applications: ApplicationWithCompany[];
  today: string;
}) {
  if (applications.length === 0) {
    return <p className="text-muted-foreground py-8 text-center text-sm">No applications match.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Company</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Stage</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Applied</TableHead>
          <TableHead>Follow-up</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {applications.map((a) => (
          <TableRow key={a.id}>
            <TableCell className="font-medium">
              <Link href={`/applications/${a.id}`} className="hover:underline">
                {a.companyName}
              </Link>
            </TableCell>
            <TableCell>{a.role}</TableCell>
            <TableCell>
              <Badge variant="secondary">{STAGE_LABELS[a.stage]}</Badge>
            </TableCell>
            <TableCell className="text-muted-foreground">{SOURCE_LABELS[a.source]}</TableCell>
            <TableCell className="text-muted-foreground">{a.appliedDate ?? "—"}</TableCell>
            <TableCell
              className={
                a.nextFollowUpDate && a.nextFollowUpDate <= today
                  ? "text-destructive font-medium"
                  : "text-muted-foreground"
              }
            >
              {a.nextFollowUpDate ?? "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
