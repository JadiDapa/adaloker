"use client";

import { useTransition, type ComponentProps, type ReactNode } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toDateKey } from "@/lib/dates";
import { FIT_LABEL } from "@/lib/job-labels";
import {
  JobApplicationFormSchema,
  ApplicationStatusValues,
  FitLevelValues,
  type JobApplicationFormDTO,
} from "@/servers/validators/job-application.validator";
import {
  createJobApplication,
  updateJobApplication,
} from "@/app/action/job-application.action";
import { statusLabel } from "./StatusBadge";
import { SOURCE_PLATFORM_DATALIST_ID } from "./source-platforms";
import type { Application } from "./types";

/** Radix Select doesn't allow an empty-string item value. */
const NO_FIT = "NONE";

export function toFormValues(app: Application): JobApplicationFormDTO {
  const date = (value: Date | null) => (value ? toDateKey(value) : "");
  return {
    company: app.company,
    position: app.position,
    externalId: app.externalId ?? "",
    location: app.location ?? "",
    category: app.category ?? "",
    fit: app.fit ?? "",
    requirements: app.requirements ?? "",
    foundAt: date(app.foundAt),
    postedAt: date(app.postedAt),
    deadline: date(app.deadline),
    salary: app.salary ?? "",
    jobUrl: app.jobUrl ?? "",
    sourcePlatform: app.sourcePlatform ?? "",
    status: app.status,
    appliedAt: date(app.appliedAt),
    notes: app.notes ?? "",
  };
}

function FormField({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}

/** Create (no `applicationId`) or edit form with every job field. When editing,
 * only the fields you actually changed are sent. */
export function ApplicationForm({
  applicationId,
  defaultValues,
  dump,
  onDone,
}: {
  applicationId?: string;
  defaultValues: JobApplicationFormDTO;
  dump?: { rawText: string; source: "AI_DUMP" | "URL_DUMP" };
  onDone: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<JobApplicationFormDTO>({
    resolver: zodResolver(JobApplicationFormSchema),
    defaultValues,
  });

  const status = useWatch({ control, name: "status" });
  const fit = useWatch({ control, name: "fit" });

  const onSubmit = (data: JobApplicationFormDTO) => {
    const changed = Object.fromEntries(
      Object.keys(dirtyFields).map((key) => [key, data[key as keyof JobApplicationFormDTO]]),
    );
    startTransition(async () => {
      const result = applicationId
        ? await updateJobApplication(applicationId, changed)
        : await createJobApplication(data, dump);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      onDone();
    });
  };

  const field = (
    name: keyof JobApplicationFormDTO,
    label: string,
    props: ComponentProps<typeof Input> = {},
  ) => (
    <FormField label={label} htmlFor={`job-${name}`} error={errors[name]?.message}>
      <Input id={`job-${name}`} {...props} {...register(name)} />
    </FormField>
  );

  const row = "grid grid-cols-1 gap-4 sm:grid-cols-2";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      <div className={row}>
        {field("position", "Position")}
        {field("company", "Company")}
      </div>
      <div className={row}>
        {field("location", "Location")}
        {field("category", "Category", { placeholder: "Electrical/MEP" })}
      </div>
      <div className={row}>
        <FormField label="Fit">
          <Select
            value={fit || NO_FIT}
            onValueChange={(v) =>
              setValue("fit", v === NO_FIT ? "" : (v as typeof fit), { shouldDirty: true })
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_FIT}>—</SelectItem>
              {FitLevelValues.map((f) => (
                <SelectItem key={f} value={f}>
                  {FIT_LABEL[f]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        {field("salary", "Salary")}
      </div>
      <div className={row}>
        {field("sourcePlatform", "Source", {
          list: SOURCE_PLATFORM_DATALIST_ID,
          placeholder: "Jobstreet, Disnakerja...",
        })}
        {field("externalId", "ID Unik", { placeholder: "JS-96322038" })}
      </div>
      {field("jobUrl", "Link")}
      <div className={row}>
        {field("foundAt", "Found date", { type: "date" })}
        {field("postedAt", "Posted date", { type: "date" })}
        {field("deadline", "Deadline", { type: "date" })}
        {field("appliedAt", "Applied date", { type: "date" })}
      </div>
      <FormField label="Status">
        <Select
          value={status}
          onValueChange={(v) => setValue("status", v as typeof status, { shouldDirty: true })}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ApplicationStatusValues.map((s) => (
              <SelectItem key={s} value={s}>
                {statusLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField label="Requirements" htmlFor="job-requirements">
        <Textarea id="job-requirements" rows={4} {...register("requirements")} />
      </FormField>
      <FormField label="Note">
        <Controller
          control={control}
          name="notes"
          render={({ field }) => (
            <RichTextEditor value={field.value ?? ""} onChange={field.onChange} />
          )}
        />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isPending}>
          {isPending ? "Saving..." : "Save application"}
        </Button>
      </div>
    </form>
  );
}
