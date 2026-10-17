import { Skeleton } from "@/components/ui/skeleton";
import { AppShell } from "./AppShell";

/** Route-level loading state rendered inside the real shell, so the top bar and
 * bottom nav stay put while the next screen streams in (no blank flash). */
export function PageSkeleton({
  variant = "list",
  rows = 6,
}: {
  variant?: "list" | "cards" | "form";
  rows?: number;
}) {
  return (
    <AppShell
      title=""
      mobileTitle={<Skeleton className="h-8 w-48 rounded-xl" />}
      contentClassName="max-w-[1440px]"
    >
      <div aria-busy="true" aria-label="Loading" className="space-y-3">
        <Skeleton className="hidden h-8 w-64 rounded-xl lg:block" />
        {variant === "list" && (
          <>
            <Skeleton className="h-11 w-full rounded-full" />
            <div className="flex gap-2 overflow-hidden">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />
              ))}
            </div>
          </>
        )}
        <div className={variant === "list" ? "grid gap-3 md:grid-cols-2 lg:grid-cols-1" : "space-y-4"}>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="neu-raised-sm flex gap-3 rounded-3xl p-3.5">
              {variant !== "form" && <Skeleton className="size-11 shrink-0 rounded-2xl" />}
              <div className="flex-1 space-y-2 py-0.5">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                {variant !== "cards" && <Skeleton className="h-3 w-1/3" />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
