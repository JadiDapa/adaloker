"use client";

import {
  useRef,
  useState,
  useTransition,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RichTextViewer } from "@/components/ui/rich-text-editor";
import { Input } from "@/components/ui/input";
import { createJobApplication } from "@/app/action/job-application.action";
import {
  ApplicationStatusValues,
  EMPTY_JOB_FORM,
  FitLevelValues,
} from "@/servers/validators/job-application.validator";
import type { ApplicationStatus, FitLevel } from "@/generated/prisma";
import { deadlineState, formatDate, toDateKey } from "@/lib/dates";
import { htmlToText } from "@/lib/html-text";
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
  label: string;
  width: number;
  sort?: SortKey;
  /** Can't be turned off in the column menu. */
  required?: boolean;
  cell: (app: Application, actions: BoardActions) => ReactNode;
};

const muted = "text-muted-foreground";
const NO_FIT = "NONE";

function TruncatedText({ text }: { text: string | null }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return <span className={muted}>—</span>;
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={() => setExpanded((e) => !e)}
      title={expanded ? "Collapse" : "Show all"}
      className={cn(
        "w-full cursor-pointer text-left whitespace-pre-wrap",
        !expanded && "line-clamp-2",
      )}
    >
      {text}
    </button>
  );
}

function DateText({ date }: { date: Date | null }) {
  return <span className={cn(muted, "text-sm whitespace-nowrap")}>{formatDate(date)}</span>;
}

function editable(
  app: Application,
  actions: BoardActions,
  field: "position" | "company" | "location" | "category" | "salary" | "sourcePlatform",
  extra?: { required?: boolean; list?: string; className?: string },
) {
  return (
    <EditableField
      value={app[field] ?? ""}
      onSave={(value) => actions.save(app, { [field]: value })}
      placeholder="—"
      {...extra}
    />
  );
}

/** Column order follows the spreadsheet. */
const COLUMNS: Column[] = [
  {
    id: "number",
    label: "#",
    width: 56,
    sort: "number",
    required: true,
    cell: (app) => <span className={muted}>{app.number}</span>,
  },
  {
    id: "externalId",
    label: "ID",
    width: 140,
    cell: (app) => (
      <span className={cn(muted, "block truncate font-mono text-xs")} title={app.externalId ?? ""}>
        {app.externalId ?? "—"}
      </span>
    ),
  },
  {
    id: "foundAt",
    label: "Found",
    width: 110,
    sort: "foundAt",
    cell: (app) => <DateText date={app.foundAt} />,
  },
  {
    id: "postedAt",
    label: "Posted",
    width: 110,
    sort: "postedAt",
    cell: (app) => <DateText date={app.postedAt} />,
  },
  {
    id: "sourcePlatform",
    label: "Source",
    width: 120,
    cell: (app, actions) =>
      editable(app, actions, "sourcePlatform", { list: SOURCE_PLATFORM_DATALIST_ID }),
  },
  {
    id: "position",
    label: "Position",
    width: 220,
    sort: "position",
    required: true,
    cell: (app, actions) =>
      editable(app, actions, "position", { required: true, className: "font-medium" }),
  },
  {
    id: "company",
    label: "Company",
    width: 180,
    sort: "company",
    required: true,
    cell: (app, actions) => editable(app, actions, "company", { required: true }),
  },
  {
    id: "location",
    label: "Location",
    width: 160,
    cell: (app, actions) => editable(app, actions, "location"),
  },
  {
    id: "category",
    label: "Category",
    width: 160,
    sort: "category",
    cell: (app, actions) => editable(app, actions, "category"),
  },
  {
    id: "fit",
    label: "Fit",
    width: 140,
    sort: "fit",
    cell: (app, actions) => (
      <Select
        value={app.fit ?? NO_FIT}
        onValueChange={(v) => actions.save(app, { fit: v === NO_FIT ? "" : (v as FitLevel) })}
      >
        <SelectTrigger
          aria-label="Fit"
          className="h-auto w-auto border-none p-0 shadow-none [&_svg]:hidden"
        >
          {app.fit ? <FitBadge fit={app.fit} /> : <span className={muted}>—</span>}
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
    ),
  },
  {
    id: "requirements",
    label: "Requirements",
    width: 240,
    cell: (app) => (
      <div className="text-xs whitespace-normal">
        <TruncatedText text={app.requirements} />
      </div>
    ),
  },
  {
    id: "deadline",
    label: "Deadline",
    width: 120,
    sort: "deadline",
    cell: (app) => {
      const state = app.deadline ? deadlineState(app.deadline) : null;
      return (
        <span
          className={cn(
            "text-sm whitespace-nowrap",
            state === "past" && "text-destructive",
            state === "soon" && "text-status-interview font-semibold",
            (state === null || state === "later") && muted,
          )}
          title={state === "past" ? "Past" : state === "soon" ? "Deadline soon" : undefined}
        >
          {formatDate(app.deadline)}
        </span>
      );
    },
  },
  {
    id: "salary",
    label: "Salary",
    width: 160,
    cell: (app, actions) => editable(app, actions, "salary"),
  },
  {
    id: "jobUrl",
    label: "Link",
    width: 60,
    cell: (app) =>
      app.jobUrl ? (
        <Link
          href={app.jobUrl}
          target="_blank"
          rel="noreferrer"
          title={app.jobUrl}
          aria-label="Open posting"
          className="text-muted-foreground hover:text-foreground inline-flex size-8 items-center justify-center"
        >
          <ExternalLink className="size-4" />
        </Link>
      ) : (
        <span className={muted}>—</span>
      ),
  },
  {
    id: "status",
    label: "Status",
    width: 150,
    sort: "status",
    required: true,
    cell: (app, actions) => (
      <Select
        value={app.status}
        onValueChange={(v) => actions.setStatus(app, v as ApplicationStatus)}
      >
        <SelectTrigger
          aria-label="Status"
          className="h-auto w-auto border-none p-0 shadow-none [&_svg]:hidden"
        >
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
    ),
  },
  {
    id: "appliedAt",
    label: "Dilamar",
    width: 150,
    cell: (app, actions) => (
      <input
        key={app.appliedAt?.toString() ?? "none"}
        type="date"
        aria-label="Tanggal dilamar"
        defaultValue={app.appliedAt ? toDateKey(app.appliedAt) : ""}
        onChange={(e) => actions.save(app, { appliedAt: e.target.value })}
        className={cn(muted, "w-full bg-transparent text-sm outline-none")}
      />
    ),
  },
  {
    id: "statusUpdatedAt",
    label: "Status updated",
    width: 140,
    sort: "statusUpdatedAt",
    cell: (app) => <DateText date={app.statusUpdatedAt} />,
  },
  {
    id: "notes",
    label: "Note",
    width: 200,
    cell: (app) =>
      app.notes ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(muted, "line-clamp-2 w-full text-left text-xs whitespace-normal")}
            >
              {htmlToText(app.notes)}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="max-h-80 w-80 overflow-y-auto">
            <RichTextViewer html={app.notes} />
          </PopoverContent>
        </Popover>
      ) : (
        <span className={muted}>—</span>
      ),
  },
];

const DEFAULT_HIDDEN = ["externalId", "postedAt", "statusUpdatedAt"];
const ACTIONS_WIDTH = 90;
/** A sliver of trailing, unstyled column so the row's shadow (applied to
 * the <tr>, which doesn't clip to border-radius) has room to bleed past the
 * last visible cell without visibly cutting into its rounded corner. */
const FILLER_WIDTH = 8;
const MIN_COLUMN_WIDTH = 56;
const MAX_COLUMN_WIDTH = 600;

/** Drag handle on a column's right edge — mirrors Excel's column-resize gesture. */
function ResizeHandle({ onResize }: { onResize: (dx: number) => void }) {
  const lastX = useRef(0);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    lastX.current = e.clientX;

    const handleMove = (ev: PointerEvent) => {
      const dx = ev.clientX - lastX.current;
      lastX.current = ev.clientX;
      onResize(dx);
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onClick={(e) => e.stopPropagation()}
      className="absolute top-0 right-0 z-10 h-full w-2 cursor-col-resize touch-none select-none hover:bg-primary/40 active:bg-primary/60"
    />
  );
}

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

/** Desktop (`lg+`) board view — a resizable, sortable, inline-editable table that
 * scrolls horizontally. Filter/sort state lives in the board (shared with the
 * mobile list). */
export function ApplicationsTable({
  filters,
  hasApplications,
}: {
  filters: ApplicationFilters;
  hasApplications: boolean;
}) {
  const { hidden, toggle } = useHiddenColumns(DEFAULT_HIDDEN);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const columns = COLUMNS.filter((c) => c.required || !hidden.has(c.id));
  const widthOf = (c: Column) => widths[c.id] ?? c.width;
  const tableWidth =
    columns.reduce((sum, c) => sum + widthOf(c), 0) + ACTIONS_WIDTH + FILLER_WIDTH;

  const resizeColumn = (column: Column, dx: number) => {
    setWidths((w) => ({
      ...w,
      [column.id]: Math.min(
        MAX_COLUMN_WIDTH,
        Math.max(MIN_COLUMN_WIDTH, (w[column.id] ?? column.width) + dx),
      ),
    }));
  };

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
        <div className="scrollbar-thin overflow-x-auto rounded-2xl pr-1 pb-2.5">
          <Table
            className="table-fixed border-separate [border-spacing:0_0.5rem]"
            style={{ width: tableWidth, minWidth: "100%" }}
          >
            <colgroup>
              {columns.map((c) => (
                <col key={c.id} style={{ width: widthOf(c) }} />
              ))}
              <col style={{ width: ACTIONS_WIDTH }} />
              <col style={{ width: FILLER_WIDTH }} />
            </colgroup>
            <TableHeader className="neu-flat rounded-xl [&_tr]:border-none">
              <TableRow className="hover:neu-flat">
                {columns.map((c) => (
                  <TableHead
                    key={c.id}
                    onClick={c.sort ? () => filters.toggleSort(c.sort!) : undefined}
                    className={cn(
                      "neu-flat text-muted-foreground relative text-xs font-semibold tracking-wide uppercase",
                      c.id === "number" && "sticky left-0 z-20",
                      c.sort && "hover:text-foreground cursor-pointer select-none",
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      {c.label}
                      {c.sort &&
                        (filters.sortKey !== c.sort ? (
                          <ArrowUpDown className="size-3 opacity-40" />
                        ) : filters.sortDir === "asc" ? (
                          <ArrowUp className="size-3" />
                        ) : (
                          <ArrowDown className="size-3" />
                        ))}
                    </span>
                    <ResizeHandle onResize={(dx) => resizeColumn(c, dx)} />
                  </TableHead>
                ))}
                <TableHead className="neu-flat" />
                <TableHead className="neu-flat" />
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

const ROW_CLASS =
  "rounded-xl [&>td:first-child]:rounded-l-xl [&>td:nth-last-child(2)]:rounded-r-xl";

function ApplicationRow({
  application,
  columns,
}: {
  application: Application;
  columns: Column[];
}) {
  const { actions, openDetail } = useBoard();

  return (
    <TableRow
      className={cn(
        "neu-raised-sm hover:neu-raised",
        ROW_CLASS,
        (application.status === "NOT_INTERESTED" || application.status === "EXPIRED") &&
          "opacity-60",
      )}
    >
      {columns.map((c) => (
        <TableCell
          key={c.id}
          className={cn(
            "overflow-hidden text-sm text-ellipsis",
            c.id === "number" && "neu-flat sticky left-0 z-10",
          )}
        >
          {c.cell(application, actions)}
        </TableCell>
      ))}
      <TableCell>
        <div className="flex items-center justify-end gap-1">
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
      <TableCell />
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
      className="h-8 border-none bg-transparent px-1 shadow-none focus-visible:ring-0"
    />
  );

  return (
    <TableRow className={cn("neu-flat border-dashed", ROW_CLASS)}>
      {columns.map((c) => (
        <TableCell key={c.id} className={cn(c.id === "number" && "neu-flat sticky left-0 z-10")}>
          {c.id === "number" && <Plus className={cn(muted, "size-3.5")} />}
          {c.id === "position" && input("position", "Position…")}
          {c.id === "company" && input("company", "Company…")}
        </TableCell>
      ))}
      <TableCell className="text-right">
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
      <TableCell />
    </TableRow>
  );
}
