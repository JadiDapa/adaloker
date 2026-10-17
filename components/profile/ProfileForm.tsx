"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CollapsibleCard } from "@/components/shared/CollapsibleCard";
import {
  PersonalProfileFormSchema,
  type PersonalProfileFormDTO,
} from "@/servers/validators/personal-profile.validator";
import { saveProfile, saveProfileFromDump, parseProfileDumpAction } from "@/app/action/personal-profile.action";
import {
  DEFAULT_EDUCATION_ENTRY_LABELS,
  DEFAULT_ORGANIZATION_ENTRY_LABELS,
} from "@/lib/profile-defaults";
import { cn } from "@/lib/utils";
import { KeyValueSection } from "./KeyValueSection";
import { EntryListSection } from "./EntryListSection";
import { WorkExperienceSection } from "./WorkExperienceSection";
import { SkillsSection } from "./SkillsSection";
import { LanguagesSection } from "./LanguagesSection";

export function ProfileForm({ defaultValues }: { defaultValues: PersonalProfileFormDTO }) {
  const [dumpText, setDumpText] = useState("");
  const [isParsing, startParsing] = useTransition();
  const [rawDumpText, setRawDumpText] = useState<string | undefined>(undefined);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { isDirty },
  } = useForm<PersonalProfileFormDTO>({
    resolver: zodResolver(PersonalProfileFormSchema),
    defaultValues,
  });

  const [
    personalData,
    contactInfo,
    educations,
    workExperience,
    organizations,
    skills,
    languages,
  ] = useWatch({
    control,
    name: [
      "personalData",
      "contactInfo",
      "educations",
      "workExperience",
      "organizations",
      "skills",
      "languages",
    ],
  });

  const [isSaving, startSaving] = useTransition();
  // An AI dump fills the form via reset(), which clears isDirty — it still needs saving.
  const hasUnsaved = isDirty || rawDumpText !== undefined;

  useEffect(() => {
    if (!hasUnsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

  const handleParse = () => {
    startParsing(async () => {
      const result = await parseProfileDumpAction(dumpText);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      reset(result.data);
      setRawDumpText(dumpText);
      toast.success("Filled the form below from your dump — review it before saving.");
    });
  };

  const onSubmit = (data: PersonalProfileFormDTO) => {
    startSaving(async () => {
      const result = rawDumpText
        ? await saveProfileFromDump(data, rawDumpText)
        : await saveProfile(data);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      reset(data);
      setRawDumpText(undefined);
      toast.success(result.message);
    });
  };

  const submit = handleSubmit(onSubmit, () =>
    toast.error("Some fields are missing a name — fill in or remove them before saving."),
  );

  return (
    <div className="space-y-4 lg:space-y-6">
      <CollapsibleCard
        title={
          <>
            <Sparkles className="size-4" />
            Fill from CV text
          </>
        }
        description={
          <>
            Paste your CV, LinkedIn &quot;About&quot; section, or just a bio &mdash; it&apos;ll
            fill the form below for you to review before saving.
          </>
        }
      >
        <div className="space-y-3">
          <Textarea
            rows={6}
            placeholder="Paste your CV or bio text here..."
            value={dumpText}
            onChange={(e) => setDumpText(e.target.value)}
          />
          <Button
            type="button"
            className="w-full sm:w-auto"
            onClick={handleParse}
            disabled={isParsing || !dumpText.trim()}
          >
            <Sparkles className="size-4" />
            {isParsing ? "Parsing..." : "Parse with AI"}
          </Button>
        </div>
      </CollapsibleCard>

      <form onSubmit={submit} className="space-y-4 lg:space-y-6">
        <CollapsibleCard
          title="Personal Data"
          meta={personalData?.length ?? 0}
          description="Add or remove fields as you need — nothing here is fixed."
          defaultOpen
        >
          <KeyValueSection control={control} register={register} name="personalData" />
        </CollapsibleCard>

        <CollapsibleCard title="Contact Information" meta={contactInfo?.length ?? 0}>
          <KeyValueSection control={control} register={register} name="contactInfo" />
        </CollapsibleCard>

        <CollapsibleCard title="Educations" meta={educations?.length ?? 0}>
          <EntryListSection
            control={control}
            register={register}
            name="educations"
            defaultLabels={DEFAULT_EDUCATION_ENTRY_LABELS}
            addLabel="Add education"
            emptyLabel="No education added yet."
          />
        </CollapsibleCard>

        <CollapsibleCard
          title="Work Experience"
          meta={workExperience?.length ?? 0}
          description="Edit most fields directly in the table — open the notebook icon for the detail field (and everything else on that row)."
        >
          <WorkExperienceSection control={control} />
        </CollapsibleCard>

        <CollapsibleCard title="Organizations Experience" meta={organizations?.length ?? 0}>
          <EntryListSection
            control={control}
            register={register}
            name="organizations"
            defaultLabels={DEFAULT_ORGANIZATION_ENTRY_LABELS}
            addLabel="Add organization"
            emptyLabel="No organization experience added yet."
          />
        </CollapsibleCard>

        <CollapsibleCard
          title="Skills"
          meta={skills?.length ?? 0}
          description="Group them under whatever categories make sense to you."
        >
          <SkillsSection control={control} />
        </CollapsibleCard>

        <CollapsibleCard title="Languages" meta={languages?.length ?? 0}>
          <LanguagesSection control={control} register={register} />
        </CollapsibleCard>

        <Button type="submit" className="hidden lg:inline-flex" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save profile"}
        </Button>
      </form>

      {/* Floating save bar — only while there are unsaved changes. Sits above the
          bottom nav on mobile, pinned to the bottom of the viewport on desktop. */}
      <div
        aria-hidden={!hasUnsaved}
        className={cn(
          "fixed inset-x-0 z-30 px-4 transition-all duration-200 lg:bottom-6",
          "bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.75rem)]",
          hasUnsaved ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
        )}
      >
        <div className="neu-raised-lg mx-auto flex max-w-xl items-center gap-2 rounded-full py-2 pr-2 pl-5">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">Unsaved changes</span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              // No args → back to the last saved values (reset(data) after a save updates them).
              reset();
              setRawDumpText(undefined);
            }}
            disabled={isSaving}
            tabIndex={hasUnsaved ? 0 : -1}
          >
            Discard
          </Button>
          <Button type="button" onClick={submit} disabled={isSaving} tabIndex={hasUnsaved ? 0 : -1}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
