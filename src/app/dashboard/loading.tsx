import { PageSkeleton } from "@/components/PageSkeleton";

/** Shown at once while this page loads on the server (see components/PageSkeleton.tsx). */
export default function Loading() {
  return <PageSkeleton />;
}
