"use client";

import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { ClipboardPaste, Plus, Sparkles, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveDialog } from "@/components/shared/ResponsiveDialog";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import {
  EMPTY_JOB_FORM,
  extractedToForm,
  type JobApplicationFormDTO,
} from "@/servers/validators/job-application.validator";
import {
  parseJobApplicationDump,
  parseJobApplicationUrl,
} from "@/app/action/job-application.action";
import { ApplicationForm } from "./ApplicationForm";

type Mode = "dump" | "url" | "manual";

/** Add-a-loker flow (AI dump / URL / manual). A right-side sheet on desktop and
 * a full-height bottom sheet on mobile; pass `trigger` to open it from e.g. the
 * mobile FAB instead of the default button. */
export function AddApplicationDialog({ trigger }: { trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("dump");
  const done = () => setOpen(false);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={setOpen}
      desktop="sheet"
      fullHeight
      trigger={
        trigger ?? (
          <Button>
            <Plus className="size-4" />
            Add application
          </Button>
        )
      }
      title="Add job application"
      description="Paste anything (an email, a job posting, a note) and let AI figure out the fields — or fill them in yourself."
      headerExtra={
        <SegmentedControl
          aria-label="How to add"
          value={mode}
          onChange={setMode}
          options={[
            { value: "dump", label: "AI dump", icon: <Sparkles /> },
            { value: "url", label: "URL", icon: <LinkIcon /> },
            { value: "manual", label: "Manual" },
          ]}
        />
      }
    >
      {mode === "manual" && (
        <ApplicationForm defaultValues={EMPTY_JOB_FORM} onDone={done} />
      )}
      {mode === "dump" && <AiDumpFlow onDone={done} />}
      {mode === "url" && <UrlDumpFlow onDone={done} />}
    </ResponsiveDialog>
  );
}

function AiDumpFlow({ onDone }: { onDone: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [text, setText] = useState("");
  const [extracted, setExtracted] = useState<JobApplicationFormDTO | null>(null);

  const handleParse = () => {
    startTransition(async () => {
      const result = await parseJobApplicationDump(text);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setExtracted(extractedToForm(result.data));
    });
  };

  if (extracted) {
    return (
      <div className="space-y-4 pt-2">
        <p className="text-muted-foreground text-sm">
          Review what the AI found, fix anything off, then save.
        </p>
        <ApplicationForm
          defaultValues={extracted}
          dump={{ rawText: text, source: "AI_DUMP" }}
          onDone={onDone}
        />
        <Button variant="ghost" size="sm" onClick={() => setExtracted(null)}>
          Back to paste
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label htmlFor="dump-text">Paste anything</Label>
        <Textarea
          id="dump-text"
          rows={8}
          placeholder="Paste a confirmation email, a job posting, an interview invite, or just jot down what happened..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <Button type="button" size="lg" className="w-full sm:w-auto" onClick={handleParse} disabled={isPending || !text.trim()}>
          <Sparkles className="size-4" />
          {isPending ? "Parsing..." : "Parse with AI"}
        </Button>
      </div>
    </div>
  );
}

function UrlDumpFlow({ onDone }: { onDone: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [url, setUrl] = useState("");
  const [extracted, setExtracted] = useState<JobApplicationFormDTO | null>(null);

  // Clipboard read needs a user gesture (and permission on some browsers), so
  // it only happens when the Paste button is tapped.
  const handlePaste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (/^https?:\/\/\S+$/i.test(text)) setUrl(text);
      else toast.error("Clipboard doesn't contain a link");
    } catch {
      toast.error("Couldn't read the clipboard — paste it manually");
    }
  };

  const handleParse = () => {
    startTransition(async () => {
      const result = await parseJobApplicationUrl(url);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setExtracted(extractedToForm({ ...result.data, jobUrl: result.data.jobUrl ?? url }));
    });
  };

  if (extracted) {
    return (
      <div className="space-y-4 pt-2">
        <p className="text-muted-foreground text-sm">
          Review what the AI found, fix anything off, then save.
        </p>
        <ApplicationForm
          defaultValues={extracted}
          dump={{ rawText: url, source: "URL_DUMP" }}
          onDone={onDone}
        />
        <Button variant="ghost" size="sm" onClick={() => setExtracted(null)}>
          Back to URL
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="space-y-2">
        <Label htmlFor="dump-url">Job posting URL</Label>
        <div className="flex gap-2">
          <Input
            id="dump-url"
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="https://www.jobstreet.co.id/job/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            onClick={handlePaste}
            className="shrink-0"
            aria-label="Paste link from clipboard"
          >
            <ClipboardPaste className="size-4" />
            Paste
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          Works for most job listing pages. Sites that require login (e.g. LinkedIn) may not
          work — paste the text into &ldquo;AI dump&rdquo; instead.
        </p>
      </div>
      <div className="flex justify-end">
        <Button type="button" size="lg" className="w-full sm:w-auto" onClick={handleParse} disabled={isPending || !url.trim()}>
          <LinkIcon className="size-4" />
          {isPending ? "Fetching..." : "Fetch & parse"}
        </Button>
      </div>
    </div>
  );
}
