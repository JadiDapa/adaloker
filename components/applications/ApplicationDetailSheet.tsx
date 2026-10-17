"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Ban, ExternalLink, Share2, Sparkles, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Monogram } from "@/components/shared/Monogram";
import { MOBILE_SHEET_CLASS } from "@/components/shared/ResponsiveDialog";
import { useIsMobile } from "@/hooks/use-media-query";
import { shareOrCopy } from "@/lib/share";
import { cn, firstName } from "@/lib/utils";
import { StatusBadge, STATUS_COLOR_VAR, statusLabel } from "./StatusBadge";
import { RichTextViewer } from "@/components/ui/rich-text-editor";
import { AttachmentsManager } from "./AttachmentsPopover";
import { EditableField, SalaryField } from "./EditableField";
import { SOURCE_PLATFORM_DATALIST_ID } from "./source-platforms";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import { useBoard } from "./board-context";
import { getMyAppliedAt, getMyStatus } from "./use-application-filters";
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
          // Don't focus the editable company field on open — that would pop the
          // keyboard (and select the text) every time a row is tapped.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            MOBILE_SHEET_CLASS,
            "data-[vaul-drawer-direction=bottom]:h-[94dvh] data-[vaul-drawer-direction=bottom]:max-h-[94dvh]",
          )}
        >
          {application && (
            <DetailContent application={application} onClose={() => onOpenChange(false)} mobile />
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
          <DetailContent application={application} onClose={() => onOpenChange(false)} />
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
  const { groupId, viewer, actions } = useBoard();
  const myStatus = getMyStatus(application, viewer.id);
  const myAppliedAt = getMyAppliedAt(application, viewer.id);

  const save = (field: Parameters<typeof actions.saveField>[1]) => (value: string) =>
    actions.saveField(application, field, value);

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
        <TitleTag className="flex items-center gap-1.5">
          <EditableField
            value={application.company}
            onSave={save("company")}
            required
            variant="inline"
            className="-ml-1 min-w-0 text-lg font-semibold text-foreground"
          />
          {application.source !== "MANUAL" && (
            <Sparkles
              className="text-muted-foreground size-3.5 shrink-0"
              aria-label="Added with AI"
            />
          )}
        </TitleTag>
        <DescriptionTag asChild>
          <div>
            <EditableField
              value={application.position}
              onSave={save("position")}
              required
              variant="inline"
              className="-ml-1 text-base text-muted-foreground lg:text-sm"
            />
          </div>
        </DescriptionTag>
        <p className="text-muted-foreground mt-0.5 font-mono text-xs">
          #{application.number} · added by {firstName(application.createdBy.name)} ·{" "}
          {format(application.createdAt, "MMM d, yyyy")}
        </p>
      </div>
    </div>
  );

  const statusSection = mobile ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Your status
        </p>
        <label className="text-muted-foreground flex items-center gap-1 text-xs">
          {statusLabel(myStatus)} date
          <input
            key={myAppliedAt?.toString() ?? "none"}
            type="date"
            defaultValue={myAppliedAt ? format(myAppliedAt, "yyyy-MM-dd") : ""}
            onChange={(e) => actions.setAppliedAt(application, e.target.value)}
            className="text-primary bg-transparent text-right text-base font-medium outline-none"
          />
        </label>
      </div>
      <div
        role="radiogroup"
        aria-label="Your status"
        className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-1"
      >
        {ApplicationStatusValues.map((status) => {
          const selected = status === myStatus;
          return (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => !selected && actions.setStatus(application, status)}
              className={cn(
                "neu-transition flex h-10 shrink-0 snap-start items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap",
                selected ? "neu-active" : "neu-raised-sm text-muted-foreground",
              )}
            >
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: STATUS_COLOR_VAR[status] }}
              />
              {statusLabel(status)}
            </button>
          );
        })}
      </div>
    </div>
  ) : (
    <div className="grid grid-cols-2 gap-4">
      <Field label="Your status">
        <Select value={myStatus} onValueChange={(v) => actions.setStatus(application, v as typeof myStatus)}>
          <SelectTrigger className="h-auto w-auto border-none p-0 shadow-none [&_svg]:hidden">
            <StatusBadge status={myStatus} />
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
      <Field label="Your application date">
        <Input
          key={myAppliedAt?.toString() ?? "none"}
          type="date"
          className="h-8"
          defaultValue={myAppliedAt ? format(myAppliedAt, "yyyy-MM-dd") : ""}
          onChange={(e) => actions.setAppliedAt(application, e.target.value)}
        />
      </Field>
    </div>
  );

  const body = (
    <>
      {statusSection}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Location">
          <EditableField
            value={application.location ?? ""}
            onSave={save("location")}
            placeholder="—"
            variant="field"
            className="w-full"
          />
        </Field>
        <Field label="Salary">
          <SalaryField value={application.salary ?? ""} onSave={save("salary")} variant="field" />
        </Field>
      </div>

      <Field label="Link">
        <div className="flex items-center gap-1.5">
          <EditableField
            value={application.jobUrl ?? ""}
            onSave={save("jobUrl")}
            placeholder="—"
            variant="field"
            className="flex-1"
          />
          {application.jobUrl && (
            <Link
              href={application.jobUrl}
              target="_blank"
              rel="noreferrer"
              className="text-muted-foreground hover:text-foreground flex size-9 shrink-0 items-center justify-center"
              aria-label="Open link"
            >
              <ExternalLink className="size-4" />
            </Link>
          )}
        </div>
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Source">
          <EditableField
            value={application.sourcePlatform ?? ""}
            onSave={save("sourcePlatform")}
            placeholder="—"
            variant="field"
            list={SOURCE_PLATFORM_DATALIST_ID}
            className="w-full"
          />
        </Field>
        <Field label="Added by">{application.createdBy.name}</Field>
      </div>

      <Separator />

      <Field label="Everyone's progress">
        {application.memberStatuses.length === 0 ? (
          <p className="text-muted-foreground">Nobody has set a status yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {application.memberStatuses.map((m) => (
              <li key={m.accountId} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  {m.account.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.account.imageUrl} alt="" className="size-7 rounded-full object-cover" />
                  ) : (
                    <span className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-full text-xs font-semibold">
                      {m.account.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="truncate">
                    {firstName(m.account.name)}
                    {m.accountId === viewer.id && <span className="text-muted-foreground"> (you)</span>}
                  </span>
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  {m.appliedAt && (
                    <span className="text-muted-foreground text-xs">
                      {format(m.appliedAt, "MMM d, yyyy")}
                    </span>
                  )}
                  <StatusBadge status={m.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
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
        <AttachmentsManager
          groupId={groupId}
          applicationId={application.id}
          attachments={application.attachments}
        />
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
      <Button variant="outline" size="icon-lg" onClick={handleShare} aria-label="Share">
        <Share2 className="size-4" />
      </Button>
      <Button
        variant="outline"
        size="icon-lg"
        onClick={() => actions.markNotInterested(application)}
        disabled={myStatus === "NOT_INTERESTED"}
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
