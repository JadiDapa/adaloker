"use client";

import {
  useState,
  useTransition,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  Columns3,
  ExternalLink,
  Info,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { createJobApplication } from "@/app/action/job-application.action";
import {
  ApplicationStatusValues,
  EMPTY_JOB_FORM,
  FitLevelValues,
} from "@/servers/validators/job-application.validator";
import type { ApplicationStatus, FitLevel } from "@/generated/prisma";
import { deadlineState, formatDate, toDateKey } from "@/lib/dates";
import { FIT_LABEL } from "@/lib/job-labels";
import { cn } from "@/lib/utils";
import { FitBadge, StatusBadge, statusLabel } from "./StatusBadge";
import { EditableField } from "./EditableField";
import { SOURCE_PLATFORM_DATALIST_ID } from "./source-platforms";
import { useHiddenColumns } from "./column-visibility";
import { useBoard, type BoardActions } from "./board-context";
import {
  ALL,
  type ApplicationFilters,
  type FitFilter,
  type SortKey,
  type StatusFilter,
} from "./use-application-filters";
import type { Application } from "./types";

type Column = {
  id: string;
  /** Name in the column menu. */
  label: string;
  /** Header lines, top to bottom — one per stacked value that can be named or sorted. */
  headers: { label: string; sort?: SortKey }[];
  /** `<col>` classes. The column without a width takes whatever is left, so the
   * table always fits its container. */
  col?: string;
  /** Can't be turned off in the column menu. */
  required?: boolean;
  cell: (app: Application, actions: BoardActions) => ReactNode;
};

const muted = "text-muted-foreground";
const NO_FIT = "NONE";
/** Bare select trigger: the badge is the control. */
const BADGE_TRIGGER =
  "data-[size=default]:h-auto w-auto max-w-full border-none p-0 shadow-none [&_svg]:hidden";
/** Inputs hug their text, so the rest of the cell still opens the detail sheet. */
const HUG = "field-sizing-content w-auto max-w-full";

function Stack({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col items-start gap-0.5">{children}</div>;
}

function editable(
  app: Application,
  actions: BoardActions,
  field: "position" | "company" | "location" | "category" | "salary" | "sourcePlatform",
  {
    className,
    ...props
  }: { required?: boolean; multiline?: boolean; list?: string; className?: string } = {},
) {
  return (
    <EditableField
      value={app[field] ?? ""}
      onSave={(value) => actions.save(app, { [field]: value })}
      placeholder="—"
      className={cn(HUG, className)}
      {...props}
    />
  );
}

function DeadlineText({ date }: { date: Date | null }) {
  const state = date ? deadlineState(date) : null;
  const hint = state === "past" ? "Deadline passed" : state === "soon" ? "Deadline soon" : "Deadline";
  return (
    <span
      className={cn(
        "flex max-w-full items-center gap-1 px-1 text-xs",
        state === "past" && "text-destructive",
        state === "soon" && "text-status-interview font-semibold",
        (state === null || state === "later") && muted,
      )}
      title={hint}
    >
      <CalendarClock aria-label={hint} className="size-3 shrink-0" />
      <span className="truncate">{formatDate(date)}</span>
    </span>
  );
}

/** Related spreadsheet columns are stacked in one cell so the table fits without
 * sideways scrolling. Requirements and notes live in the detail sheet only. */
const COLUMNS: Column[] = [
  {
    id: "number",
    label: "#",
    headers: [{ label: "#", sort: "number" }],
    col: "w-12 xl:w-14",
    required: true,
    cell: (app) => <span className={muted}>{app.number}</span>,
  },
  {
    id: "externalId",
    label: "ID",
    headers: [{ label: "ID" }],
    col: "w-28",
    cell: (app) => (
      <span className={cn(muted, "block truncate font-mono text-xs")} title={app.externalId ?? ""}>
        {app.externalId ?? "—"}
      </span>
    ),
  },
  {
    id: "position",
    label: "Position / Company",
    headers: [
      { label: "Position", sort: "position" },
      { label: "Company", sort: "company" },
    ],
    required: true,
    cell: (app, actions) => (
      <Stack>
        {editable(app, actions, "position", {
          required: true,
          multiline: true,
          className: "font-semibold",
        })}
        {editable(app, actions, "company", {
          required: true,
          className: cn(muted, "text-xs"),
        })}
      </Stack>
    ),
  },
  {
    id: "source",
    label: "Source / Found",
    headers: [{ label: "Source" }, { label: "Found", sort: "foundAt" }],
    col: "w-28 xl:w-32",
    cell: (app, actions) => (
      <Stack>
        {editable(app, actions, "sourcePlatform", { list: SOURCE_PLATFORM_DATALIST_ID })}
        <span className={cn(muted, "px-1 text-xs")} title="Found">
          {formatDate(app.foundAt)}
        </span>
        {app.postedAt && (
          <span
            className={cn(muted, "max-w-full truncate px-1 text-[0.6875rem] opacity-80")}
            title={`Posted ${formatDate(app.postedAt)}`}
          >
            Post {formatDate(app.postedAt)}
          </span>
        )}
      </Stack>
    ),
  },
  {
    id: "location",
    label: "Location / Category",
    headers: [{ label: "Location" }, { label: "Category", sort: "category" }],
    col: "w-[16%]",
    cell: (app, actions) => (
      <Stack>
        {editable(app, actions, "location", { multiline: true })}
        {editable(app, actions, "category", { className: cn(muted, "text-xs") })}
      </Stack>
    ),
  },
  {
    id: "pay",
    label: "Salary / Deadline",
    headers: [{ label: "Salary" }, { label: "Deadline", sort: "deadline" }],
    col: "w-32 xl:w-36",
    cell: (app, actions) => (
      <Stack>
        {editable(app, actions, "salary", { multiline: true })}
        <DeadlineText date={app.deadline} />
      </Stack>
    ),
  },
  {
    id: "status",
    label: "Status / Fit",
    headers: [
      { label: "Status", sort: "status" },
      { label: "Fit", sort: "fit" },
    ],
    col: "w-32 xl:w-36",
    required: true,
    cell: (app, actions) => (
      <Stack>
        <Select
          value={app.status}
          onValueChange={(v) => actions.setStatus(app, v as ApplicationStatus)}
        >
          <SelectTrigger aria-label="Status" className={BADGE_TRIGGER}>
            <StatusBadge status={app.status} />
          </SelectTrigger>
          <SelectContent>
            {ApplicationStatusValues.map((s) => (
              <SelectItem key={s} value={s}>
                {statusLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={app.fit ?? NO_FIT}
          onValueChange={(v) => actions.save(app, { fit: v === NO_FIT ? "" : (v as FitLevel) })}
        >
          <SelectTrigger aria-label="Fit" className={BADGE_TRIGGER}>
            {app.fit ? <FitBadge fit={app.fit} /> : <span className={cn(muted, "px-2")}>—</span>}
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
      </Stack>
    ),
  },
  {
    id: "applied",
    label: "Dilamar / Updated",
    headers: [{ label: "Dilamar" }, { label: "Updated", sort: "statusUpdatedAt" }],
    col: "w-34 xl:w-36",
    cell: (app, actions) => (
      <Stack>
        <span className={cn(muted, "text-[0.6875rem] leading-4")}>Dilamar</span>
        <input
          key={app.appliedAt?.toString() ?? "none"}
          type="date"
          aria-label="Tanggal dilamar"
          defaultValue={app.appliedAt ? toDateKey(app.appliedAt) : ""}
          onChange={(e) => actions.save(app, { appliedAt: e.target.value })}
          className="w-full min-w-0 bg-transparent text-xs outline-none focus-visible:neu-focus-ring"
        />
        <span
          className={cn(muted, "max-w-full truncate text-[0.6875rem] leading-4")}
          title={`Status updated ${formatDate(app.statusUpdatedAt)}`}
        >
          Upd {formatDate(app.statusUpdatedAt)}
        </span>
      </Stack>
    ),
  },
];

const DEFAULT_HIDDEN = ["externalId"];

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="w-40 shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label}: all</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Desktop (`lg+`) board view — a sortable, inline-editable table that always fits
 * the page width. Filter/sort state lives in the board (shared with the mobile list). */
export function ApplicationsTable({
  filters,
  hasApplications,
}: {
  filters: ApplicationFilters;
  hasApplications: boolean;
}) {
  const { hidden, toggle } = useHiddenColumns(DEFAULT_HIDDEN);
  const columns = COLUMNS.filter((c) => c.required || !hidden.has(c.id));

  const asOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));

  return (
    <div className="hidden space-y-3 lg:block">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={filters.search}
            onChange={(e) => filters.setSearch(e.target.value)}
            placeholder="Search position, company, requirements, #number..."
            aria-label="Search applications"
            className="pl-9"
          />
        </div>
        <FilterSelect
          label="Status"
          value={filters.statusFilter}
          onChange={(v) => filters.setStatusFilter(v as StatusFilter)}
          options={ApplicationStatusValues.map((s) => ({ value: s, label: statusLabel(s) }))}
        />
        <FilterSelect
          label="Fit"
          value={filters.fitFilter}
          onChange={(v) => filters.setFitFilter(v as FitFilter)}
          options={FitLevelValues.map((f) => ({ value: f, label: FIT_LABEL[f] }))}
        />
        <FilterSelect
          label="Category"
          value={filters.categoryFilter}
          onChange={filters.setCategoryFilter}
          options={asOptions(filters.categories)}
        />
        <FilterSelect
          label="Source"
          value={filters.sourceFilter}
          onChange={filters.setSourceFilter}
          options={asOptions(filters.sources)}
        />
        <Button
          variant={filters.deadlineSoon ? "default" : "outline"}
          aria-pressed={filters.deadlineSoon}
          onClick={() => filters.setDeadlineSoon(!filters.deadlineSoon)}
        >
          Deadline soon
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              <Columns3 className="size-4" />
              Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {COLUMNS.filter((c) => !c.required).map((c) => (
              <DropdownMenuCheckboxItem
                key={c.id}
                checked={!hidden.has(c.id)}
                onCheckedChange={() => toggle(c.id)}
                // Keep the menu open to toggle several columns in a row.
                onSelect={(e) => e.preventDefault()}
              >
                {c.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {(filters.sheetFilterCount > 0 || filters.search || filters.statusFilter !== ALL) && (
          <Button variant="ghost" onClick={filters.reset}>
            Reset
          </Button>
        )}
      </div>

      {hasApplications && filters.visibleApplications.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">
          No applications match your search or filters.
        </p>
      ) : (
        // No sideways scroll to clip, so let the rows' shadows spill out.
        <div className="pb-2.5 [&>[data-slot=table-container]]:overflow-visible">
          <Table className="table-fixed border-separate [border-spacing:0_0.5rem]">
            <colgroup>
              {columns.map((c) => (
                <col key={c.id} className={c.col} />
              ))}
              <col className="w-26 xl:w-28" />
            </colgroup>
            <TableHeader className="neu-flat [&_tr]:border-none">
              <TableRow className="hover:neu-flat">
                {columns.map((c) => (
                  <TableHead key={c.id} className="h-auto px-2 py-1 align-bottom">
                    <div className="flex flex-col items-start">
                      {c.headers.map((h) => (
                        <HeaderLabel key={h.label} {...h} filters={filters} />
                      ))}
                    </div>
                  </TableHead>
                ))}
                <TableHead className="h-auto px-2">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filters.visibleApplications.map((app) => (
                <ApplicationRow key={app.id} application={app} columns={columns} />
              ))}
              <QuickAddRow columns={columns} />
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function HeaderLabel({
  label,
  sort,
  filters,
}: {
  label: string;
  sort?: SortKey;
  filters: ApplicationFilters;
}) {
  const text = "text-muted-foreground px-1 text-xs leading-5 font-semibold tracking-wide uppercase";
  if (!sort) return <span className={text}>{label}</span>;

  const Icon =
    filters.sortKey !== sort ? ArrowUpDown : filters.sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => filters.toggleSort(sort)}
      aria-label={`Sort by ${label}`}
      className={cn(text, "hover:text-foreground flex max-w-full cursor-pointer items-center gap-1")}
    >
      <span className="truncate">{label}</span>
      <Icon className={cn("size-3 shrink-0", filters.sortKey !== sort && "opacity-40")} />
    </button>
  );
}

const ROW_CLASS = "rounded-xl [&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl";
const CELL_CLASS = "overflow-hidden px-2 py-2 text-sm";

function ApplicationRow({
  application,
  columns,
}: {
  application: Application;
  columns: Column[];
}) {
  const { actions, openDetail } = useBoard();

  const handleClick = (e: ReactMouseEvent<HTMLTableRowElement>) => {
    const target = e.target as HTMLElement;
    // Select menus are portals: their clicks bubble here through React, not the DOM.
    if (!e.currentTarget.contains(target)) return;
    if (target.closest("a, button, input, textarea")) return;
    if (window.getSelection()?.toString()) return;
    openDetail(application.id);
  };

  return (
    <TableRow
      onClick={handleClick}
      className={cn(
        "neu-raised-sm hover:neu-raised h-22 cursor-pointer",
        ROW_CLASS,
        (application.status === "NOT_INTERESTED" || application.status === "EXPIRED") &&
          "opacity-60",
      )}
    >
      {columns.map((c) => (
        <TableCell key={c.id} className={CELL_CLASS}>
          {c.cell(application, actions)}
        </TableCell>
      ))}
      <TableCell className="px-1">
        <div className="flex items-center justify-end">
          {application.jobUrl && (
            <Button asChild variant="ghost" size="icon" className="size-8">
              <Link
                href={application.jobUrl}
                target="_blank"
                rel="noreferrer"
                title={application.jobUrl}
                aria-label="Open posting"
              >
                <ExternalLink className="size-4" />
              </Link>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            title="View / edit details"
            aria-label="View or edit details"
            onClick={() => openDetail(application.id)}
          >
            <Info className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive hover:text-destructive size-8"
            onClick={() => actions.requestDelete(application)}
            title="Delete"
            aria-label="Delete"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

const EMPTY_DRAFT = { position: "", company: "" };

/** A permanent blank row pinned to the bottom of the table — type position +
 * company directly into the cells (Notion-style) and hit Enter to save. Everything
 * else can be filled in later from the row itself. */
function QuickAddRow({ columns }: { columns: Column[] }) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [isPending, startTransition] = useTransition();

  const canSave = draft.company.trim() !== "" && draft.position.trim() !== "";

  const commit = () => {
    if (!canSave || isPending) return;
    startTransition(async () => {
      const result = await createJobApplication({ ...EMPTY_JOB_FORM, ...draft });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setDraft(EMPTY_DRAFT);
    });
  };

  const input = (field: "position" | "company", placeholder: string) => (
    <Input
      value={draft[field]}
      disabled={isPending}
      onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
      }}
      placeholder={placeholder}
      aria-label={`New loker ${field}`}
      className="h-8 w-full border-none bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
    />
  );

  return (
    <TableRow className={cn("neu-flat border-dashed", ROW_CLASS)}>
      {columns.map((c) => (
        <TableCell key={c.id} className={CELL_CLASS}>
          {c.id === "number" && <Plus className={cn(muted, "size-3.5")} />}
          {c.id === "position" && (
            <Stack>
              {input("position", "Position…")}
              {input("company", "Company…")}
            </Stack>
          )}
        </TableCell>
      ))}
      <TableCell className="px-1 text-right">
        <Button
          size="icon"
          className="size-8"
          disabled={!canSave || isPending}
          onClick={commit}
          title="Add loker"
          aria-label="Add loker"
        >
          <Plus className="size-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}
