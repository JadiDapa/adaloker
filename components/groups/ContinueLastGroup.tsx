"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLastGroup } from "@/hooks/use-last-group";
import { Monogram } from "@/components/shared/Monogram";

/** Mobile "pick up where you left off" card for the last opened board. Hidden
 * if that group is no longer one of `groupIds` (left/removed). */
export function ContinueLastGroup({ groupIds }: { groupIds: string[] }) {
  const lastGroup = useLastGroup();
  if (!lastGroup || !groupIds.includes(lastGroup.id)) return null;

  return (
    <Link
      href={`/groups/${lastGroup.id}`}
      className="neu-raised neu-press bg-primary/5 mb-5 flex items-center gap-3 rounded-3xl p-4 lg:hidden"
    >
      <Monogram text={lastGroup.name} />
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          Continue
        </p>
        <p className="truncate font-semibold">{lastGroup.name}</p>
      </div>
      <span className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-full">
        <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}
