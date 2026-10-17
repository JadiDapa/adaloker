import Link from "next/link";
import { requireAccount } from "@/lib/clerk-session";
import { GroupService } from "@/servers/services/group.service";
import { AppShell } from "@/components/shared/AppShell";
import { GroupDialogs } from "@/components/groups/GroupDialogs";
import { ContinueLastGroup } from "@/components/groups/ContinueLastGroup";
import { Monogram } from "@/components/shared/Monogram";
import { TopBarButton } from "@/components/shared/TopBarButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Plus, Users } from "lucide-react";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export default async function GroupsPage() {
  const account = await requireAccount();
  const groups = await GroupService.listForAccount(account.id);

  return (
    <AppShell
      title="Your groups"
      subtitle="Each group is a shared job-application board — everyone in it sees the same list."
      actions={<GroupDialogs />}
      mobileActions={
        <GroupDialogs
          trigger={
            <TopBarButton aria-label="New or join group">
              <Plus />
            </TopBarButton>
          }
        />
      }
    >
      {groups.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <span className="neu-pressed-sm flex size-16 items-center justify-center rounded-full">
              <Users className="text-primary size-7" />
            </span>
            <p className="text-muted-foreground max-w-xs text-sm">
              You&apos;re not in any group yet. Create one or join with an invite code to get
              started.
            </p>
            <GroupDialogs />
          </CardContent>
        </Card>
      ) : (
        <>
          <ContinueLastGroup groupIds={groups.map((g) => g.id)} />

          {/* Mobile/tablet: inset grouped list */}
          <ul className="neu-raised-sm divide-border/70 divide-y overflow-hidden rounded-3xl lg:hidden">
            {groups.map((group) => (
              <li key={group.id}>
                <Link
                  href={`/groups/${group.id}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors active:bg-muted/60"
                >
                  <Monogram text={group.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{group.name}</p>
                      {group.role === "OWNER" && (
                        <Badge variant="secondary" className="shrink-0">
                          Owner
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground text-sm">
                      {plural(group._count.members, "member")} ·{" "}
                      {group._count.applications} loker
                    </p>
                  </div>
                  <ChevronRight className="text-muted-foreground size-5 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop: card grid */}
          <div className="hidden gap-4 sm:grid-cols-2 lg:grid">
            {groups.map((group) => (
              <Link key={group.id} href={`/groups/${group.id}`}>
                <Card className="hover:shadow-[var(--shadow-raised-lg)]">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{group.name}</CardTitle>
                      {group.role === "OWNER" && <Badge variant="secondary">Owner</Badge>}
                    </div>
                  </CardHeader>
                  <CardContent className="text-muted-foreground flex items-center gap-4 text-sm">
                    <span className="flex items-center gap-1">
                      <Users className="size-4" />
                      {plural(group._count.members, "member")}
                    </span>
                    <span>{plural(group._count.applications, "application")}</span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
