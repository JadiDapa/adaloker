import Link from "next/link";
import { requireAccount } from "@/lib/clerk-session";
import { GroupService } from "@/servers/services/group.service";
import { JobApplicationService } from "@/servers/services/job-application.service";
import { AppShell } from "@/components/shared/AppShell";
import { Fab } from "@/components/shared/Fab";
import { topBarButtonClass } from "@/components/shared/TopBarButton";
import { GroupSwitcher } from "@/components/groups/GroupSwitcher";
import { AddApplicationDialog } from "@/components/applications/AddApplicationDialog";
import { ApplicationsBoard } from "@/components/applications/ApplicationsBoard";
import { SourcePlatformDatalist } from "@/components/applications/source-platforms";
import { Button } from "@/components/ui/button";
import { Plus, Settings } from "lucide-react";

export default async function GroupBoardPage({ params }: PageProps<"/groups/[groupId]">) {
  const { groupId } = await params;

  const account = await requireAccount();
  const [group, applications, groups] = await Promise.all([
    GroupService.getById(groupId),
    JobApplicationService.listForGroup(groupId),
    GroupService.listForAccount(account.id),
  ]);

  if (!group) return null;

  return (
    <AppShell
      title={group.name}
      subtitle="Shared board — everything added here is visible to the whole group."
      contentClassName="max-w-[1440px]"
      actions={
        <>
          <Button variant="outline" size="icon" asChild>
            <Link href={`/groups/${groupId}/settings`} aria-label="Group settings">
              <Settings className="size-4" />
            </Link>
          </Button>
          <AddApplicationDialog groupId={groupId} />
        </>
      }
      mobileActions={
        <Link
          href={`/groups/${groupId}/settings`}
          aria-label="Group settings"
          className={topBarButtonClass}
        >
          <Settings />
        </Link>
      }
      mobileTitle={
        <GroupSwitcher
          current={{ id: group.id, name: group.name }}
          groups={groups.map((g) => ({
            id: g.id,
            name: g.name,
            applicationCount: g._count.applications,
          }))}
        />
      }
      fab={
        <div className="lg:hidden">
          <AddApplicationDialog
            groupId={groupId}
            trigger={<Fab icon={<Plus />} label="Add loker" />}
          />
        </div>
      }
    >
      <SourcePlatformDatalist />
      <ApplicationsBoard
        groupId={groupId}
        viewer={{ id: account.id, name: account.name, imageUrl: account.imageUrl ?? null }}
        applications={applications}
      />
    </AppShell>
  );
}
