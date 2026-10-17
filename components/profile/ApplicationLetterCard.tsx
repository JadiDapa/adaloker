"use client";

import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { format, formatDistanceToNowStrict } from "date-fns";
import { FileText, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Fab } from "@/components/shared/Fab";
import { ResponsiveDialog } from "@/components/shared/ResponsiveDialog";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import {
  saveLetterTemplate,
  generateApplicationLetter,
  deleteApplicationLetter,
} from "@/app/action/application-letter.action";

type ApplicationLetter = {
  id: string;
  companyName: string;
  position: string;
  date: Date;
  pdfUrl: string;
  pdfName: string;
  expiresAt: Date;
};

const TEMPLATE_PLACEHOLDER =
  "{{date}}\nDear Hiring Team,\n{{company}}\nI am ..., applying for the {{position}} position at {{company}}....";

/**
 * Letter template + generated letters. Desktop: one card with both. Mobile: a
 * segmented control switches between the letters list and the template editor,
 * and "Generate" is a floating action button.
 */
export function ApplicationLetterCard({
  letterTemplate,
  letters,
}: {
  letterTemplate: string | null;
  letters: ApplicationLetter[];
}) {
  const [template, setTemplate] = useState(letterTemplate ?? "");
  const [isSavingTemplate, startSavingTemplate] = useTransition();
  const [isDeleting, startDeleting] = useTransition();
  const [genOpen, setGenOpen] = useState(false);
  const [tab, setTab] = useState<"letters" | "template">(letterTemplate ? "letters" : "template");
  const hasTemplate = !!template.trim();
  const templateChanged = template !== (letterTemplate ?? "");

  const handleSaveTemplate = () => {
    startSavingTemplate(async () => {
      const result = await saveLetterTemplate(template);
      if (!result.ok) toast.error(result.error);
      else toast.success(result.message);
    });
  };

  const handleDelete = (letterId: string) => {
    startDeleting(async () => {
      const result = await deleteApplicationLetter(letterId);
      if (!result.ok) toast.error(result.error);
      else toast.success(result.message);
    });
  };

  const templateHelp = (
    <>
      Use <code>{"{{date}}"}</code>, <code>{"{{company}}"}</code>, and{" "}
      <code>{"{{position}}"}</code> placeholders. Each generated letter is kept as a PDF for 7
      days, then automatically deleted.
    </>
  );

  return (
    <>
      {/* ---------- Mobile / tablet ---------- */}
      <div className="space-y-4 lg:hidden">
        <SegmentedControl
          aria-label="Letters or template"
          value={tab}
          onChange={setTab}
          options={[
            { value: "letters", label: `Letters${letters.length ? ` · ${letters.length}` : ""}` },
            { value: "template", label: "Template" },
          ]}
        />

        {tab === "letters" ? (
          letters.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span className="neu-pressed-sm flex size-16 items-center justify-center rounded-full">
                <FileText className="text-primary size-7" />
              </span>
              <p className="font-semibold">No letters yet</p>
              <p className="text-muted-foreground max-w-xs text-sm">
                {hasTemplate
                  ? "Tap Generate to fill your template for a company and get a PDF."
                  : "Write your letter template first, then generate a PDF for each company."}
              </p>
              {!hasTemplate && (
                <Button variant="outline" onClick={() => setTab("template")}>
                  Write template
                </Button>
              )}
            </div>
          ) : (
            <ul className="space-y-3">
              {letters.map((letter) => (
                <li key={letter.id} className="neu-raised-sm flex items-center gap-1 rounded-3xl p-2 pl-3">
                  <Link
                    href={letter.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-3 py-1 active:opacity-60"
                  >
                    <span className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-2xl">
                      <FileText className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{letter.companyName}</span>
                      <span className="text-muted-foreground block truncate text-sm">
                        {letter.position}
                      </span>
                      <span
                        className="text-muted-foreground mt-0.5 block text-xs"
                        suppressHydrationWarning
                      >
                        Expires in {formatDistanceToNowStrict(letter.expiresAt)}
                      </span>
                    </span>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    className="text-muted-foreground shrink-0"
                    onClick={() => handleDelete(letter.id)}
                    disabled={isDeleting}
                    aria-label={`Delete letter for ${letter.companyName}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="space-y-3">
            <p className="text-muted-foreground px-1 text-sm">{templateHelp}</p>
            <Textarea
              aria-label="Letter template"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              rows={14}
              placeholder={TEMPLATE_PLACEHOLDER}
              className="min-h-[50dvh]"
            />
            <Button
              size="lg"
              className="w-full"
              onClick={handleSaveTemplate}
              disabled={isSavingTemplate || !templateChanged}
            >
              {isSavingTemplate ? "Saving..." : templateChanged ? "Save template" : "Saved"}
            </Button>
          </div>
        )}

        <GenerateLetterDialog
          open={genOpen}
          onOpenChange={setGenOpen}
          trigger={
            <Fab
              icon={<Plus />}
              label="Generate"
              onClick={(e) => {
                if (!hasTemplate) {
                  e.preventDefault();
                  setTab("template");
                  toast.info("Write and save your letter template first.");
                }
              }}
            />
          }
        />
      </div>

      {/* ---------- Desktop ---------- */}
      <Card className="hidden lg:flex">
        <CardHeader>
          <CardTitle>Application letter</CardTitle>
          <CardDescription>Write a reusable letter template. {templateHelp}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="letter-template">Letter template</Label>
            <Textarea
              id="letter-template"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              rows={10}
              placeholder={TEMPLATE_PLACEHOLDER}
            />
            <div className="flex justify-between">
              <Button size="sm" variant="outline" onClick={handleSaveTemplate} disabled={isSavingTemplate}>
                Save template
              </Button>
              <GenerateLetterDialog
                trigger={
                  <Button size="sm" disabled={!hasTemplate}>
                    <Plus className="size-4" />
                    Generate letter
                  </Button>
                }
              />
            </div>
          </div>

          {letters.length > 0 && (
            <div className="space-y-2 border-t pt-4">
              {letters.map((letter) => (
                <div key={letter.id} className="flex items-center gap-3 text-sm">
                  <Link
                    href={letter.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center gap-2 hover:underline"
                  >
                    <FileText className="size-4 shrink-0" />
                    <span className="truncate">
                      {letter.companyName} — {letter.position}
                    </span>
                  </Link>
                  <span className="text-muted-foreground shrink-0 text-xs" suppressHydrationWarning>
                    expires in {formatDistanceToNowStrict(letter.expiresAt)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(letter.id)}
                    disabled={isDeleting}
                    aria-label={`Delete letter for ${letter.companyName}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function GenerateLetterDialog({
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  trigger,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger: ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const onOpenChange = controlledOnOpenChange ?? setUncontrolledOpen;

  const today = format(new Date(), "yyyy-MM-dd");
  const [date, setDate] = useState(today);
  const [companyName, setCompanyName] = useState("");
  const [position, setPosition] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleGenerate = () => {
    startTransition(async () => {
      const result = await generateApplicationLetter({ date, companyName, position });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      setCompanyName("");
      setPosition("");
      onOpenChange(false);
    });
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={trigger}
      title="Generate application letter"
      description="Fills your saved template and renders it as a PDF, kept for 7 days."
      footer={
        <Button
          size="lg"
          className="w-full sm:w-auto"
          onClick={handleGenerate}
          disabled={isPending || !companyName.trim() || !position.trim() || !date}
        >
          {isPending ? "Generating..." : "Generate"}
        </Button>
      }
    >
      <div className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="letter-company">Company name</Label>
          <Input
            id="letter-company"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Schneider Electric"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="letter-position">Position</Label>
          <Input
            id="letter-position"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="Electrical Design Engineer"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="letter-date">Date</Label>
          <Input id="letter-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
