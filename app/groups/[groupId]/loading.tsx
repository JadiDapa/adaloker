import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function Loading() {
  return <PageSkeleton variant="list" rows={6} />;
}
