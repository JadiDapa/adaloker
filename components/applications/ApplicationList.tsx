"use client";

import { Fragment } from "react";
import { Briefcase, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AGE_BUCKET_LABEL, ageBucket, type AgeBucket } from "@/lib/relative-time";
import { ApplicationListItem } from "./ApplicationListItem";
import type { Application } from "./types";

function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: typeof Briefcase;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="neu-pressed-sm flex size-16 items-center justify-center rounded-full">
        <Icon className="text-primary size-7" />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground max-w-xs text-sm">{body}</p>
      {action}
    </div>
  );
}

/**
 * Mobile/tablet board list. In the default (newest-first) order rows are
 * grouped under "Last 24 hours / This week / …" headers like a feed; once the
 * user picks a sort, grouping would be meaningless and is dropped. Tablets get
 * a two-column grid of the same cards.
 */
export function ApplicationList({
  applications,
  totalCount,
  grouped,
  onClearFilters,
}: {
  applications: Application[];
  totalCount: number;
  grouped: boolean;
  onClearFilters: () => void;
}) {
  if (totalCount === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title="No loker yet"
        body="Add the first job posting for your group — paste a link, dump some text, or fill it in by hand."
      />
    );
  }

  if (applications.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No matches"
        body="Nothing on this board matches your search or filters."
        action={
          <Button variant="outline" onClick={onClearFilters}>
            Clear filters
          </Button>
        }
      />
    );
  }

  const buckets: (AgeBucket | null)[] = applications.map((app) =>
    grouped ? ageBucket(app.createdAt) : null,
  );

  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {applications.map((app, index) => {
        const bucket = buckets[index];
        const showHeader = bucket !== null && bucket !== buckets[index - 1];
        return (
          <Fragment key={app.id}>
            {showHeader && (
              <li
                aria-hidden
                className="text-muted-foreground col-span-full px-1 pt-2 text-xs font-semibold tracking-wide uppercase first:pt-0"
                suppressHydrationWarning
              >
                {AGE_BUCKET_LABEL[bucket]}
              </li>
            )}
            <ApplicationListItem application={app} />
          </Fragment>
        );
      })}
    </ul>
  );
}
