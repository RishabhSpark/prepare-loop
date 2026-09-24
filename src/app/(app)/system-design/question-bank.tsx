import Link from "next/link";
import { DifficultyBadge } from "@/components/dsa/badges";
import { SD_QUESTIONS } from "@/presets/sd-data";

export function QuestionBank({ practiced }: { practiced: Map<string, number> }) {
  const categories = [...new Set(SD_QUESTIONS.map((q) => q[1]))];
  return (
    <div className="flex flex-col gap-6">
      {categories.map((category) => (
        <section key={category}>
          <h2 className="text-muted-foreground mb-2 text-sm font-medium">{category}</h2>
          <ul className="divide-y rounded-xl border">
            {SD_QUESTIONS.filter((q) => q[1] === category).map(([name, , difficulty]) => {
              const count = practiced.get(name.toLowerCase()) ?? 0;
              return (
                <li key={name} className="flex flex-wrap items-center gap-3 p-3">
                  <span className="min-w-0 flex-1 text-sm font-medium">{name}</span>
                  <DifficultyBadge difficulty={difficulty} />
                  <span className="text-muted-foreground w-24 text-xs">
                    {count === 0 ? "not practised" : `practised ${count}×`}
                  </span>
                  <Link
                    href={`/system-design?tab=practice&problem=${encodeURIComponent(name)}`}
                    className="text-sm underline-offset-4 hover:underline"
                  >
                    Log practice
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
