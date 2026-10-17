"use client";

import { useState } from "react";
import { Cell, Pie, PieChart } from "recharts";
import { Briefcase, ChevronDown, ListChecks, Send, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/use-media-query";
import { statusLabel, STATUS_COLOR_VAR, STATUS_DESCRIPTION } from "./StatusBadge";
import { getMyStatus } from "./use-application-filters";
import type { ApplicationStatus } from "@/generated/prisma";
import type { Application } from "./types";

type ChartEntry = {
  status: ApplicationStatus;
  label: string;
  value: number;
  description: string;
  fill: string;
};

export type StatTarget = "all" | "applied" | "offer";

const chartConfig = Object.fromEntries(
  ApplicationStatusValues.map((status) => [
    status,
    { label: statusLabel(status), color: STATUS_COLOR_VAR[status] },
  ]),
) satisfies ChartConfig;

/**
 * Your own progress across the board. Desktop: 4 stat cards + a pie card.
 * Mobile: a swipeable row of compact tiles (tapping one filters the list) and
 * the pie tucked into a collapsible "Status breakdown".
 */
export function ApplicationStats({
  viewerAccountId,
  applications,
  onSelect,
}: {
  viewerAccountId: string;
  applications: Application[];
  /** Tapping a mobile tile applies the matching filter. */
  onSelect?: (target: StatTarget) => void;
}) {
  // Recharts can't measure a hidden container, so each pie only mounts while
  // its copy (desktop card / opened mobile disclosure) is actually on screen.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  const total = applications.length;
  if (total === 0) return null;

  const myStatuses = applications.map((app) => getMyStatus(app, viewerAccountId));

  const counts = Object.fromEntries(
    ApplicationStatusValues.map((status) => [
      status,
      myStatuses.filter((s) => s === status).length,
    ]),
  ) as Record<ApplicationStatus, number>;

  const statCards: {
    label: string;
    value: number;
    description: string;
    icon: typeof Briefcase;
    target?: StatTarget;
  }[] = [
    {
      label: "Total Loker",
      value: total,
      description: "All tracked applications",
      icon: Briefcase,
      target: "all",
    },
    {
      label: "Applied",
      value: total - counts.WISHLIST,
      description: "Moved past wishlist",
      icon: Send,
      target: "applied",
    },
    {
      label: "In Process",
      value: counts.OA + counts.INTERVIEW,
      description: "Assessment or interview stage",
      icon: ListChecks,
    },
    {
      label: "Offers",
      value: counts.OFFER,
      description: "Offers received",
      icon: Trophy,
      target: "offer",
    },
  ];

  const chartData: ChartEntry[] = ApplicationStatusValues.filter(
    (status) => counts[status] > 0,
  ).map((status) => ({
    status,
    label: statusLabel(status),
    value: counts[status],
    description: STATUS_DESCRIPTION[status],
    fill: STATUS_COLOR_VAR[status],
  }));

  return (
    <>
      {/* Mobile / tablet */}
      <div className="mb-2 space-y-3 lg:hidden">
        <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-2 md:-mx-6 md:grid md:grid-cols-4 md:overflow-visible md:px-6">
          {statCards.map((stat) => {
            const content = (
              <>
                <span className="neu-flat flex size-8 items-center justify-center rounded-full">
                  <stat.icon className="text-primary size-4" />
                </span>
                <span className="text-2xl leading-none font-semibold tabular-nums">
                  {stat.value}
                </span>
                <span className="text-muted-foreground text-xs font-medium">{stat.label}</span>
              </>
            );
            const tileClass =
              "neu-raised-sm flex w-[8.5rem] shrink-0 snap-start flex-col items-start gap-2 rounded-3xl p-3.5 text-left md:w-auto";
            const target = stat.target;
            return target && onSelect ? (
              <button
                key={stat.label}
                type="button"
                onClick={() => onSelect(target)}
                className={cn(tileClass, "neu-press")}
              >
                {content}
              </button>
            ) : (
              <div key={stat.label} className={tileClass}>
                {content}
              </div>
            );
          })}
        </div>

        <details
          className="neu-raised-sm group rounded-3xl"
          onToggle={(e) => setBreakdownOpen(e.currentTarget.open)}
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              Status breakdown
              <span className="flex -space-x-0.5">
                {chartData.map((entry) => (
                  <span
                    key={entry.status}
                    aria-hidden
                    className="ring-background size-2.5 rounded-full ring-1"
                    style={{ backgroundColor: entry.fill }}
                  />
                ))}
              </span>
            </span>
            <ChevronDown className="text-muted-foreground size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex items-center gap-4 px-4 pb-4">
            <div className="h-28 shrink-0">
              {breakdownOpen && !isDesktop && <StatusPie data={chartData} />}
            </div>
            <StatusLegend data={chartData} total={total} />
          </div>
        </details>
      </div>

      {/* Desktop */}
      <div className="mb-6 hidden grid-cols-5 gap-4 lg:grid">
        <div className="col-span-3 grid grid-cols-2 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.label} size="sm">
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</p>
                  <p className="text-muted-foreground mt-0.5 truncate text-xs">
                    {stat.description}
                  </p>
                </div>
                <div className="neu-flat flex size-9 shrink-0 items-center justify-center rounded-full">
                  <stat.icon className="text-primary size-4" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card size="sm" className="col-span-2">
          <CardHeader>
            <CardTitle>Status breakdown</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 items-center gap-4">
            {isDesktop && <StatusPie data={chartData} />}
            <StatusLegend data={chartData} total={total} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function StatusPie({ data }: { data: ChartEntry[] }) {
  return (
    <div className="neu-raised-sm flex aspect-square h-full max-h-full shrink-0 items-center justify-center rounded-full p-3">
      <ChartContainer config={chartConfig} className="aspect-square h-full w-auto">
        <PieChart>
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                hideLabel
                nameKey="label"
                formatter={(value, _name, item) => (
                  <div className="flex min-w-36 flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="size-2 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: item.payload.fill }}
                      />
                      <span className="font-medium">{item.payload.label}</span>
                      <span className="text-muted-foreground ml-auto font-mono tabular-nums">
                        {value}
                      </span>
                    </div>
                    <span className="text-muted-foreground text-xs">
                      {item.payload.description}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="55%"
            outerRadius="100%"
            paddingAngle={2}
            strokeWidth={2}
            stroke="var(--background)"
          >
            {data.map((entry) => (
              <Cell key={entry.status} fill={entry.fill} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
    </div>
  );
}

function StatusLegend({ data, total }: { data: ChartEntry[]; total: number }) {
  return (
    <ul className="min-w-0 flex-1 space-y-2">
      {data.map((entry) => (
        <li key={entry.status} className="flex items-center gap-2 text-sm">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-[2px]"
            style={{ backgroundColor: entry.fill }}
          />
          <span className="min-w-0 flex-1 truncate">{entry.label}</span>
          <span className="text-muted-foreground shrink-0 font-mono text-xs tabular-nums">
            {entry.value} · {Math.round((entry.value / total) * 100)}%
          </span>
        </li>
      ))}
    </ul>
  );
}
