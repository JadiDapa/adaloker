"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { FileText, LayoutGrid, Users, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLastGroup } from "@/hooks/use-last-group";
import { isPathActive } from "./NavLink";

type Tab = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

/** Hides the bar while the on-screen keyboard is up, so it doesn't ride on top
 * of the keyboard on Android (iOS overlays the keyboard and is unaffected). */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setOpen(window.innerHeight - vv.height > 150);
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);
  return open;
}

/** Mobile/tablet tab bar (hidden at `lg`, where the pill header takes over). */
export function BottomNav() {
  const pathname = usePathname();
  const lastGroup = useLastGroup();
  const keyboardOpen = useKeyboardOpen();
  const { user } = useUser();

  const tabs: Tab[] = [
    {
      key: "board",
      label: "Board",
      href: lastGroup ? `/groups/${lastGroup.id}` : "/groups",
      icon: LayoutGrid,
      isActive: (p) => p.startsWith("/groups/"),
    },
    {
      key: "groups",
      label: "Groups",
      href: "/groups",
      icon: Users,
      isActive: (p) => p === "/groups",
    },
    {
      key: "letters",
      label: "Letters",
      href: "/letters",
      icon: FileText,
      isActive: (p) => isPathActive(p, "/letters"),
    },
    {
      key: "profile",
      label: "Profile",
      href: "/profile",
      icon: UserRound,
      isActive: (p) => isPathActive(p, "/profile"),
    },
  ];

  return (
    <nav
      aria-label="Main"
      className={cn(
        "pb-safe fixed inset-x-0 bottom-0 z-40 lg:hidden",
        "transition-transform duration-200",
        keyboardOpen && "translate-y-full",
      )}
    >
      <div className="neu-raised mx-auto flex h-(--bottom-nav-h) max-w-xl items-stretch justify-around rounded-t-[1.75rem] px-2 md:mb-3 md:rounded-[1.75rem]">
        {tabs.map((tab) => {
          const active = tab.isActive(pathname);
          const showAvatar = tab.key === "profile" && user?.imageUrl;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex min-w-16 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "neu-transition flex h-8 w-14 items-center justify-center rounded-full",
                  active ? "neu-active" : "group-active:neu-pressed-sm",
                )}
              >
                {showAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.imageUrl}
                    alt=""
                    className={cn(
                      "size-6 rounded-full object-cover",
                      active && "ring-primary ring-2 ring-offset-1 ring-offset-background",
                    )}
                  />
                ) : (
                  <tab.icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                )}
              </span>
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
