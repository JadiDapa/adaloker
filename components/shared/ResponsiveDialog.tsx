"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-media-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

/** Bottom-sheet surface shared by every mobile drawer in the app: neumorphic
 * card instead of maia's bordered one, edge-to-edge at the bottom so it reads
 * like a native sheet, and safe-area aware. */
export const MOBILE_SHEET_CLASS =
  "p-0 before:inset-x-0 before:top-0 before:bottom-0 before:rounded-b-none before:rounded-t-[2rem] before:border-none before:shadow-[var(--shadow-raised-lg)]";

/**
 * One dialog API that renders as a swipe-to-dismiss bottom sheet (vaul Drawer)
 * on mobile, and as a centered Dialog or a right-side Sheet on desktop.
 *
 * Header and footer stay pinned while the body scrolls; on mobile the footer
 * also clears the home indicator.
 */
export function ResponsiveDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  headerExtra,
  footer,
  children,
  desktop = "dialog",
  fullHeight = false,
  desktopClassName,
  bodyClassName,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Rendered with `asChild` — must be a single element that accepts a ref. */
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Extra content under the title/description (e.g. a segmented control). */
  headerExtra?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  desktop?: "dialog" | "sheet";
  /** Mobile only: open at (almost) full screen height instead of fitting content. */
  fullHeight?: boolean;
  desktopClassName?: string;
  bodyClassName?: string;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
        {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
        <DrawerContent
          // Opening a sheet shouldn't throw the on-screen keyboard up over it.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            MOBILE_SHEET_CLASS,
            "data-[vaul-drawer-direction=bottom]:max-h-[94dvh]",
            fullHeight && "data-[vaul-drawer-direction=bottom]:h-[94dvh]",
          )}
        >
          <DrawerHeader className="px-5 pt-3 pb-2 text-left md:text-left">
            <DrawerTitle className="text-lg font-semibold">{title}</DrawerTitle>
            {description && <DrawerDescription>{description}</DrawerDescription>}
            {headerExtra && <div className="pt-2">{headerExtra}</div>}
          </DrawerHeader>
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4",
              !footer && "pb-[calc(env(safe-area-inset-bottom)+1.25rem)]",
              bodyClassName,
            )}
          >
            {children}
          </div>
          {footer && (
            <DrawerFooter className="border-border/60 border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
              {footer}
            </DrawerFooter>
          )}
        </DrawerContent>
      </Drawer>
    );
  }

  if (desktop === "sheet") {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
        <SheetContent
          className={cn("w-full gap-0 data-[side=right]:sm:max-w-2xl", desktopClassName)}
        >
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
            {headerExtra && <div className="pt-2">{headerExtra}</div>}
          </SheetHeader>
          <div className={cn("flex-1 overflow-y-auto px-6 pb-6", bodyClassName)}>
            {children}
          </div>
          {footer && <SheetFooter className="border-t pt-4">{footer}</SheetFooter>}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className={desktopClassName}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
          {headerExtra && <div className="pt-2">{headerExtra}</div>}
        </DialogHeader>
        <div className={bodyClassName}>{children}</div>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
