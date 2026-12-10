"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, ExternalLink, Pencil, Share2, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Monogram } from "@/components/shared/Monogram";
import { MOBILE_SHEET_CLASS } from "@/components/shared/ResponsiveDialog";
import { useIsMobile } from "@/hooks/use-media-query";
import { shareOrCopy } from "@/lib/share";
import { deadlineState, formatDate, toDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FitBadge, StatusBadge, STATUS_COLOR_VAR, statusLabel } from "./StatusBadge";
import { RichTextViewer } from "@/components/ui/rich-text-editor";
import { AttachmentsManager } from "./AttachmentsPopover";
import { ApplicationForm, toFormValues } from "./ApplicationForm";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import { useBoard } from "./board-context";
import type { Application } from "./types";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-muted-foreground text-xs">{label}</p>
      <div className="text-sm">{children}</div>
    </div>
  );
}

/**
 * Full detail + editing for one application. Controlled by the board (one
 * instance serves every row): a right-side Sheet on desktop, a tall swipe-down
 * bottom sheet with a sticky action bar on mobile.
 */
export function ApplicationDetailSheet({
  application,
  open,
  onOpenChange,
}: {
  application: Application | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
        <DrawerContent
          // Don't autofocus a field on open — that would pop the
          // keyboard (and select the text) every time a row is tapped.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            MOBILE_SHEET_CLASS,
            "data-[vaul-drawer-direction=bottom]:h-[94dvh] data-[vaul-drawer-direction=bottom]:max-h-[94dvh]",
          )}
        >
          {application && (
            <DetailContent
              key={application.id}
              application={application}
              onClose={() => onOpenChange(false)}
              mobile
            />
          )}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-full gap-0 data-[side=right]:sm:max-w-2xl"
      >
        {application && (
          <DetailContent
            key={application.id}
            application={application}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailContent({
  application,
  onClose,
  mobile = false,
}: {
  application: Application;
  onClose: () => void;
  mobile?: boolean;
}) {
  const { actions } = useBoard();
  const [editing, setEditing] = useState(false);
  const status = application.status;
  const appliedAt = application.appliedAt;
  const deadline = application.deadline;

  const handleShare = () =>
    shareOrCopy({
      title: `${application.company} — ${application.position}`,
      text: [
        `${application.company} — ${application.position}`,
        application.location,
        application.salary,
      ]
        .filter(Boolean)
        .join("\n"),
      url: application.jobUrl ?? undefined,
    });

  const handleDelete = () => {
    onClose();
    actions.requestDelete(application);
  };

  const TitleTag = mobile ? DrawerTitle : SheetTitle;
  const DescriptionTag = mobile ? DrawerDescription : SheetDescription;

  const header = (
    <div className="flex items-start gap-3">
      <Monogram text={application.company} className="size-12" />
      <div className="min-w-0 flex-1">
        <TitleTag className="flex items-center gap-1.5 text-lg font-semibold">
          <span className="min-w-0 truncate">{application.company}</span>
          {application.source !== "MANUAL" && (
            <Sparkles
              className="text-muted-foreground size-3.5 shrink-0"
              aria-label="Added automatically"
            />
          )}
        </TitleTag>
        <DescriptionTag className="text-muted-foreground text-base lg:text-sm">
          {application.position}
        </DescriptionTag>
        <p className="text-muted-foreground mt-0.5 font-mono text-xs break-all">
          #{application.number}
          {application.externalId && ` · ${application.externalId}`}
        </p>
      </div>
    </div>
  );

  const appliedInput = (className: string) => (
    <input
      key={appliedAt?.toString() ?? "none"}
      type="date"
      aria-label="Tanggal dilamar"
      defaultValue={appliedAt ? toDateKey(appliedAt) : ""}
      onChange={(e) => actions.save(application, { appliedAt: e.target.value })}
      className={className}
    />
  );

  const statusSection = mobile ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Status
        </p>
        <label className="text-muted-foreground flex items-center gap-1 text-xs">
          Dilamar
          {appliedInput("text-primary bg-transparent text-right text-base font-medium outline-none")}
        </label>
      </div>
      <div
        role="radiogroup"
        aria-label="Status"
        className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-1"
      >
        {ApplicationStatusValues.map((s) => {
          const selected = s === status;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => !selected && actions.setStatus(application, s)}
              className={cn(
                "neu-transition flex h-10 shrink-0 snap-start items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap",
                selected ? "neu-active" : "neu-raised-sm text-muted-foreground",
              )}
            >
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: STATUS_COLOR_VAR[s] }}
              />
              {statusLabel(s)}
            </button>
          );
        })}
      </div>
    </div>
  ) : (
    <div className="grid grid-cols-2 gap-4">
      <Field label="Status">
        <Select value={status} onValueChange={(v) => actions.setStatus(application, v as typeof status)}>
          <SelectTrigger className="h-auto w-auto border-none p-0 shadow-none [&_svg]:hidden">
            <StatusBadge status={status} />
          </SelectTrigger>
          <SelectContent>
            {ApplicationStatusValues.map((s) => (
              <SelectItem key={s} value={s}>
                {statusLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Tanggal dilamar">
        {appliedInput("neu-pressed-sm bg-background h-8 w-full rounded-md px-2 text-sm outline-none")}
      </Field>
    </div>
  );

  const body = editing ? (
    <ApplicationForm
      applicationId={application.id}
      defaultValues={toFormValues(application)}
      onDone={() => setEditing(false)}
    />
  ) : (
    <>
      {statusSection}

      <div className="grid grid-cols-2 gap-4">
        <Field label="Location">{application.location ?? "—"}</Field>
        <Field label="Category">{application.category ?? "—"}</Field>
        <Field label="Fit">{application.fit ? <FitBadge fit={application.fit} /> : "—"}</Field>
        <Field label="Salary">{application.salary ?? "—"}</Field>
        <Field label="Source">{application.sourcePlatform ?? "—"}</Field>
        <Field label="Deadline">
          <span
            className={cn(
              deadline && deadlineState(deadline) === "past" && "text-destructive",
              deadline && deadlineState(deadline) === "soon" && "text-status-interview font-semibold",
            )}
          >
            {formatDate(deadline)}
          </span>
        </Field>
        <Field label="Found">{formatDate(application.foundAt)}</Field>
        <Field label="Posted">{formatDate(application.postedAt)}</Field>
        <Field label="Status updated">{formatDate(application.statusUpdatedAt)}</Field>
      </div>

      <Field label="Link">
        {application.jobUrl ? (
          <Link
            href={application.jobUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary break-all hover:underline"
          >
            {application.jobUrl}
          </Link>
        ) : (
          "—"
        )}
      </Field>

      <Field label="Requirements">
        <p className="break-words whitespace-pre-wrap">{application.requirements ?? "—"}</p>
      </Field>

      <Separator />

      <div className="space-y-1">
        <Label>Note</Label>
        {application.notes ? (
          <RichTextViewer html={application.notes} />
        ) : (
          <p className="text-muted-foreground text-sm">No note yet.</p>
        )}
      </div>

      <Separator />

      <div className="space-y-1">
        <Label>Attachments</Label>
        <AttachmentsManager applicationId={application.id} attachments={application.attachments} />
      </div>
    </>
  );

  const actionBar = (
    <div className="flex items-center gap-2">
      {application.jobUrl ? (
        <Button asChild size="lg" className="flex-1">
          <Link href={application.jobUrl} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" />
            Open posting
          </Link>
        </Button>
      ) : (
        <div className="flex-1" />
      )}
      <Button
        variant="outline"
        size="icon-lg"
        onClick={() => setEditing((e) => !e)}
        aria-label={editing ? "Back to details" : "Edit"}
        title={editing ? "Back to details" : "Edit"}
      >
        {editing ? <ArrowLeft className="size-4" /> : <Pencil className="size-4" />}
      </Button>
      <Button variant="outline" size="icon-lg" onClick={handleShare} aria-label="Share">
        <Share2 className="size-4" />
      </Button>
      <Button
        variant="outline"
        size="icon-lg"
        onClick={() => actions.markNotInterested(application)}
        disabled={status === "NOT_INTERESTED"}
        aria-label="Mark as not interested"
        title="Not interested"
      >
        <Ban className="size-4" />
      </Button>
      <Button variant="destructive" size="icon-lg" onClick={handleDelete} aria-label="Delete">
        <Trash2 className="size-4" />
      </Button>
    </div>
  );

  if (mobile) {
    return (
      <>
        <div className="px-5 pt-3 pb-4">{header}</div>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-6">
          {body}
        </div>
        <div className="border-border/60 border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {actionBar}
        </div>
      </>
    );
  }

  return (
    <>
      <SheetHeader className="pr-14">{header}</SheetHeader>
      <div className="flex-1 space-y-6 overflow-y-auto px-6 pb-6">{body}</div>
      <SheetFooter className="border-t pt-4">{actionBar}</SheetFooter>
    </>
  );
}
