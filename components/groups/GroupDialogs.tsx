"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog } from "@/components/shared/ResponsiveDialog";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Plus } from "lucide-react";
import { createGroup, joinGroup } from "@/app/action/group.action";
import {
  CreateGroupSchema,
  JoinGroupSchema,
  type CreateGroupDTO,
  type JoinGroupDTO,
} from "@/servers/validators/group.validator";

type Mode = "create" | "join";

/** Create-or-join dialog. Pass `trigger` to open it from something other than
 * the default "New or join group" button (e.g. the mobile top bar's "+"). */
export function GroupDialogs({ trigger }: { trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("create");

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        trigger ?? (
          <Button>
            <Plus className="size-4" />
            New or join group
          </Button>
        )
      }
      title="Groups"
      description="Create a new group to share a job-application board with friends, or join one with an invite code."
      headerExtra={
        <SegmentedControl
          aria-label="Create or join"
          value={mode}
          onChange={setMode}
          options={[
            { value: "create", label: "Create" },
            { value: "join", label: "Join" },
          ]}
        />
      }
    >
      {mode === "create" ? (
        <CreateGroupForm onDone={() => setOpen(false)} />
      ) : (
        <JoinGroupForm onDone={() => setOpen(false)} />
      )}
    </ResponsiveDialog>
  );
}

function CreateGroupForm({ onDone }: { onDone: () => void }) {
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateGroupDTO>({ resolver: zodResolver(CreateGroupSchema) });

  const onSubmit = (data: CreateGroupDTO) => {
    startTransition(async () => {
      const result = await createGroup(data);
      if (result && !result.ok) {
        toast.error(result.error);
        return;
      }
      onDone();
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label htmlFor="name">Group name</Label>
        <Input id="name" placeholder="e.g. Job Hunt Squad" {...register("name")} />
        {errors.name && <p className="text-destructive text-sm">{errors.name.message}</p>}
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isPending}>
          {isPending ? "Creating..." : "Create group"}
        </Button>
      </div>
    </form>
  );
}

function JoinGroupForm({ onDone }: { onDone: () => void }) {
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<JoinGroupDTO>({ resolver: zodResolver(JoinGroupSchema) });

  const onSubmit = (data: JoinGroupDTO) => {
    startTransition(async () => {
      const result = await joinGroup(data);
      if (result && !result.ok) {
        toast.error(result.error);
        return;
      }
      onDone();
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label htmlFor="inviteCode">Invite code</Label>
        <Input
          id="inviteCode"
          placeholder="e.g. K3F9QX2A"
          autoCapitalize="characters"
          autoComplete="off"
          className="font-mono tracking-widest uppercase"
          {...register("inviteCode")}
        />
        {errors.inviteCode && (
          <p className="text-destructive text-sm">{errors.inviteCode.message}</p>
        )}
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isPending}>
          {isPending ? "Joining..." : "Join group"}
        </Button>
      </div>
    </form>
  );
}
