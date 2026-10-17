import { requireAccount } from "@/lib/clerk-session";
import { GroupService } from "@/servers/services/group.service";
import { AppShell } from "@/components/shared/AppShell";
import { InviteCodeCard } from "@/components/groups/InviteCodeCard";
import { WhatsappGroupLinkCard } from "@/components/groups/WhatsappGroupLinkCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export default async function GroupSettingsPage({
  params,
}: PageProps<"/groups/[groupId]/settings">) {
  const { groupId } = await params;
  const account = await requireAccount();

  const [group, members, membership] = await Promise.all([
    GroupService.getById(groupId),
    GroupService.listMembers(groupId),
    GroupService.getMembership(groupId, account.id),
  ]);

  if (!group || !membership) return null;

  return (
    <AppShell
      title={`${group.name} settings`}
      backHref={`/groups/${groupId}`}
      backLabel={group.name}
    >
      <div className="space-y-6">
        <InviteCodeCard
          key={group.inviteCode}
          groupId={groupId}
          groupName={group.name}
          inviteCode={group.inviteCode}
          isOwner={membership.role === "OWNER"}
        />

        <WhatsappGroupLinkCard
          key={group.whatsappGroupJid}
          groupId={groupId}
          whatsappGroupJid={group.whatsappGroupJid}
          isOwner={membership.role === "OWNER"}
        />

        <Card>
          <CardHeader>
            <CardTitle>
              Members <span className="text-muted-foreground font-normal">· {members.length}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-border/70 divide-y">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Avatar size="lg">
                    <AvatarImage src={m.account.imageUrl ?? undefined} />
                    <AvatarFallback>{m.account.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {m.account.name}
                    {m.account.id === account.id && (
                      <span className="text-muted-foreground font-normal"> (you)</span>
                    )}
                  </span>
                  {m.role === "OWNER" && <Badge variant="secondary">Owner</Badge>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
