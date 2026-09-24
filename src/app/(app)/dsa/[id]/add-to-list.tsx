"use client";

import { ListPlus } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { addProblemsToListAction } from "../../lists/actions";

/** "Add to list…" menu listing the lists I own. */
export function AddToList({
  problemId,
  lists,
}: {
  problemId: string;
  lists: { id: string; title: string }[];
}) {
  const [pending, startTransition] = useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={pending}>
          <ListPlus /> Add to list
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Your lists</DropdownMenuLabel>
        {lists.map((l) => (
          <DropdownMenuItem
            key={l.id}
            onSelect={() =>
              startTransition(async () => {
                const result = await addProblemsToListAction(l.id, [problemId]);
                if (result?.error) toast.error(result.error);
                else if (result?.message) toast.success(result.message);
              })
            }
          >
            {l.title}
          </DropdownMenuItem>
        ))}
        {lists.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem asChild>
          <Link href="/lists">{lists.length === 0 ? "Create a list first" : "Manage lists"}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
