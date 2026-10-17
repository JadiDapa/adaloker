import Link from "next/link";
import Image from "next/image";
import { UserButton } from "@clerk/nextjs";
import { LayoutGrid, UserRound, FileText } from "lucide-react";
import { ToggleTheme } from "./ToggleTheme";
import { NavLink } from "./NavLink";
import { MobileTopBar } from "./MobileTopBar";
import { BottomNav } from "./BottomNav";
import { cn } from "@/lib/utils";

/**
 * Shell for every authenticated page.
 *
 * - `lg+`: the floating pill header with text nav, and a page heading row
 *   (`title`/`subtitle` + `actions`).
 * - below `lg`: a native-style top app bar (back chevron, compact title that
 *   appears on scroll, icon `mobileActions`), a large page title, the bottom
 *   tab bar, and an optional floating action button (`fab`).
 */
export function AppShell({
  children,
  title,
  subtitle,
  actions,
  mobileActions,
  mobileTitle,
  backHref,
  backLabel,
  fab,
  contentClassName,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  /** Right side of the desktop heading row. */
  actions?: React.ReactNode;
  /** Icon buttons on the right of the mobile top bar. */
  mobileActions?: React.ReactNode;
  /** Replaces the mobile large title (e.g. a tappable group switcher). */
  mobileTitle?: React.ReactNode;
  /** Shows a back chevron in the mobile top bar. */
  backHref?: string;
  backLabel?: string;
  /** Mobile-only floating action button (see `Fab`). */
  fab?: React.ReactNode;
  /** Overrides the main content container's max-width — defaults to `max-w-5xl`. */
  contentClassName?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background lg:px-10 xl:px-20">
      <header className="neu-raised-sm sticky top-0 z-40 my-6 hidden items-center justify-between rounded-full px-6 py-4 lg:flex">
        <Link href="/groups" className="flex items-center gap-2 font-semibold">
          <Image src="/images/logo.png" alt="Adaloker" width={32} height={32} />
          Adaloker
        </Link>
        <nav className="flex items-center gap-3">
          <NavLink href="/groups" icon={<LayoutGrid className="size-4" />}>
            Groups
          </NavLink>
          <NavLink href="/profile" icon={<UserRound className="size-4" />}>
            Profile
          </NavLink>
          <NavLink href="/letters" icon={<FileText className="size-4" />}>
            Letters
          </NavLink>
          <ToggleTheme />
          <UserButton />
        </nav>
      </header>

      <MobileTopBar
        title={title}
        backHref={backHref}
        backLabel={backLabel}
        actions={mobileActions}
      />

      <main
        className={cn(
          "w-full flex-1 px-4 pt-1 pb-nav md:px-6 lg:px-4 lg:py-6",
          contentClassName,
        )}
      >
        <div className="mb-4 lg:hidden">
          {mobileTitle ?? (
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">{title}</h1>
          )}
          {subtitle && (
            <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">{subtitle}</p>
          )}
        </div>

        <div className="mb-6 hidden items-center justify-between gap-4 lg:flex">
          <div>
            <h1 className="text-2xl font-semibold">{title}</h1>
            {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>

        {children}
      </main>

      {fab}
      <BottomNav />
    </div>
  );
}
