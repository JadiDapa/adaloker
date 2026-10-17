"use client";

import { Toaster } from "@/components/ui/sonner";
import { useIsMobile } from "@/hooks/use-media-query";

/** On mobile, toasts drop from the top so they never collide with the bottom
 * nav / FAB; desktop keeps sonner's default bottom-right corner. */
export function AppToaster() {
  const isMobile = useIsMobile();
  return (
    <Toaster
      position={isMobile ? "top-center" : "bottom-right"}
      offset={isMobile ? { top: "calc(env(safe-area-inset-top) + 0.75rem)" } : undefined}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
    />
  );
}
