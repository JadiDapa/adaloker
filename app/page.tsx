import { Plus } from "lucide-react";
import { requireOwner } from "@/lib/clerk-session";
import { JobApplicationService } from "@/servers/services/job-application.service";
import { AppShell } from "@/components/shared/AppShell";
import { Fab } from "@/components/shared/Fab";
import { AddApplicationDialog } from "@/components/applications/AddApplicationDialog";
import { ApplicationsBoard } from "@/components/applications/ApplicationsBoard";
import { SourcePlatformDatalist } from "@/components/applications/source-platforms";

export default async function BoardPage() {
  await requireOwner();
  const applications = await JobApplicationService.list();

  return (
    <AppShell
      title="Job tracker"
      contentClassName="max-w-[1600px]"
      actions={<AddApplicationDialog />}
      fab={
        <div className="lg:hidden">
          <AddApplicationDialog trigger={<Fab icon={<Plus />} label="Add loker" />} />
        </div>
      }
    >
      <SourcePlatformDatalist />
      <ApplicationsBoard applications={applications} />
    </AppShell>
  );
}
