"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { APPLICATION_STAGES, type ApplicationStage } from "@/core/domain";
import { STAGE_LABELS } from "@/lib/pipeline-labels";
import { cn } from "@/lib/utils";
import { moveApplicationAction } from "./application-actions";

export type BoardCard = {
  id: string;
  stage: ApplicationStage;
  companyName: string;
  companyTier: number;
  role: string;
  appliedDate: string | null;
  nextFollowUpDate: string | null;
};

type Columns = Record<ApplicationStage, BoardCard[]>;

function group(cards: BoardCard[]): Columns {
  const columns = Object.fromEntries(APPLICATION_STAGES.map((s) => [s, []])) as unknown as Columns;
  for (const c of cards) columns[c.stage].push(c);
  return columns;
}

function isStage(id: UniqueIdentifier): id is ApplicationStage {
  return (APPLICATION_STAGES as readonly string[]).includes(String(id));
}

function Card({ card, today }: { card: BoardCard; today: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });
  const followUpDue = card.nextFollowUpDate !== null && card.nextFollowUpDate <= today;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={`${card.companyName}, ${card.role}. Press space to pick up and move.`}
      className={cn(
        "bg-card focus-visible:ring-ring/50 cursor-grab touch-none rounded-lg border p-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]",
        isDragging && "opacity-60 shadow-md",
      )}
    >
      <div className="flex items-center gap-1.5">
        {card.companyTier === 1 && (
          <span className="size-1.5 shrink-0 rounded-full bg-amber-500" title="Tier 1" />
        )}
        <Link
          href={`/applications/${card.id}`}
          className="truncate font-medium hover:underline"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {card.companyName}
        </Link>
      </div>
      <div className="text-muted-foreground truncate">{card.role}</div>
      {(card.appliedDate || card.nextFollowUpDate) && (
        <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-2 text-xs">
          {card.appliedDate && <span>Applied {card.appliedDate}</span>}
          {card.nextFollowUpDate && (
            <span className={cn(followUpDue && "text-destructive font-medium")}>
              Follow up {card.nextFollowUpDate}
            </span>
          )}
        </div>
      )}
    </li>
  );
}

function Column({
  stage,
  cards,
  today,
}: {
  stage: ApplicationStage;
  cards: BoardCard[];
  today: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <section
      aria-label={STAGE_LABELS[stage]}
      className={cn(
        "bg-muted/40 flex w-60 shrink-0 flex-col rounded-xl border p-2",
        isOver && "ring-ring/40 ring-2",
      )}
    >
      <h2 className="flex items-center justify-between px-1 pb-2 text-sm font-medium">
        {STAGE_LABELS[stage]}
        <span className="text-muted-foreground text-xs tabular-nums">{cards.length}</span>
      </h2>
      <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-16 flex-1 flex-col gap-2">
          {cards.map((c) => (
            <Card key={c.id} card={c} today={today} />
          ))}
        </ul>
      </SortableContext>
    </section>
  );
}

/**
 * Kanban board. Mouse: drag cards. Keyboard: Tab to a card, Space to pick it up, arrow keys
 * to move, Space to drop, Escape to cancel. Moves are saved (and recorded in the stage
 * history) when dropped.
 */
export function Board({ cards, today }: { cards: BoardCard[]; today: string }) {
  const router = useRouter();
  const [columns, setColumns] = useState(() => group(cards));
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function stageOf(id: UniqueIdentifier, cols: Columns = columns): ApplicationStage | null {
    if (isStage(id)) return id;
    return APPLICATION_STAGES.find((s) => cols[s].some((c) => c.id === id)) ?? null;
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setColumns((prev) => {
      const from = stageOf(active.id, prev);
      const to = stageOf(over.id, prev);
      if (!from || !to || from === to) return prev;
      const card = prev[from].find((c) => c.id === active.id)!;
      const target = prev[to];
      const overIndex = isStage(over.id)
        ? target.length
        : target.findIndex((c) => c.id === over.id);
      const index = overIndex < 0 ? target.length : overIndex;
      return {
        ...prev,
        [from]: prev[from].filter((c) => c.id !== active.id),
        [to]: [...target.slice(0, index), { ...card, stage: to }, ...target.slice(index)],
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const stage = stageOf(active.id);
    if (!over || !stage) return;
    const column = columns[stage];
    const from = column.findIndex((c) => c.id === active.id);
    const overIndex = isStage(over.id)
      ? column.length - 1
      : column.findIndex((c) => c.id === over.id);
    const next = overIndex >= 0 && overIndex !== from ? arrayMove(column, from, overIndex) : column;
    setColumns({ ...columns, [stage]: next });
    const index = next.findIndex((c) => c.id === active.id);
    const original = cards.find((c) => c.id === active.id);
    const originalIndex = original
      ? cards.filter((c) => c.stage === original.stage).findIndex((c) => c.id === active.id)
      : -1;
    if (original?.stage === stage && originalIndex === index) return;
    startTransition(async () => {
      const res = await moveApplicationAction(String(active.id), stage, index);
      if (res?.error) {
        toast.error(res.error);
        router.refresh();
      } else if (original && original.stage !== stage) {
        toast.success(`Moved to ${STAGE_LABELS[stage]}.`);
      }
    });
  }

  return (
    <DndContext
      id="applications-board"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setColumns(group(cards))}
    >
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
        {APPLICATION_STAGES.map((s) => (
          <Column key={s} stage={s} cards={columns[s]} today={today} />
        ))}
      </div>
    </DndContext>
  );
}
