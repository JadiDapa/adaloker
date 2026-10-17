"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Copy, RefreshCw, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { regenerateInviteCode } from "@/app/action/group.action";
import { shareOrCopy } from "@/lib/share";

export function InviteCodeCard({
  groupId,
  groupName,
  inviteCode,
  isOwner,
}: {
  groupId: string;
  groupName: string;
  inviteCode: string;
  isOwner: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteCode);
    toast.success("Invite code copied");
  };

  const handleShare = () => {
    const url = `${window.location.origin}/join/${inviteCode}`;
    shareOrCopy({
      title: `Join ${groupName} on Adaloker`,
      text: `Join "${groupName}" on Adaloker to track loker together:`,
      url,
    });
  };

  const handleRegenerate = () => {
    startTransition(async () => {
      const result = await regenerateInviteCode(groupId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite code</CardTitle>
        <CardDescription>Share this with friends so they can join the group.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <code className="neu-pressed-sm min-w-0 flex-1 truncate rounded-2xl bg-background px-4 py-3 text-center font-mono text-xl tracking-[0.3em] sm:text-left">
            {inviteCode}
          </code>
          <Button variant="outline" size="icon-lg" onClick={handleCopy} aria-label="Copy invite code">
            <Copy className="size-4" />
          </Button>
          {isOwner && (
            <Button
              variant="outline"
              size="icon-lg"
              onClick={handleRegenerate}
              disabled={isPending}
              aria-label="Generate a new invite code"
              title="Generate a new code (the old one stops working)"
            >
              <RefreshCw className={isPending ? "size-4 animate-spin" : "size-4"} />
            </Button>
          )}
        </div>
        <Button className="w-full sm:w-auto" size="lg" onClick={handleShare}>
          <Share2 className="size-4" />
          Share invite link
        </Button>
      </CardContent>
    </Card>
  );
}
