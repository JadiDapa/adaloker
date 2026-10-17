import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** 44px round icon button styling for the mobile top bar (also for <Link>s). */
export const topBarButtonClass =
  "text-primary neu-transition flex size-11 items-center justify-center rounded-full active:neu-pressed-sm hover:bg-muted/50 [&_svg]:size-5";

/** Spreads props onto the <button>, so it also works as an `asChild` dialog/menu trigger. */
export function TopBarButton({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" className={cn(topBarButtonClass, className)} {...props} />;
}
