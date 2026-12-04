"use client";

import DashboardView from "@/components/dashboard/DashboardView";
import { ReportsPanel } from "@/components/reports/ReportsPanel";
import {
  Button,
  Card,
  SectionHeader,
  Skeleton,
} from "@/components/ui/kit";
import { useCurrentUser } from "@/lib/current-user";

import { AgentQueueView } from "./AgentQueueView";
import { MyTicketsView } from "./MyTicketsView";

function RoleLandingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading your workspace"
      className="space-y-4 pt-1"
    >
      <div className="space-y-2 px-1">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-3 w-80 max-w-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-[122px] rounded-card" />
        ))}
      </div>
      <Skeleton className="h-[320px] rounded-card" />
      <span className="sr-only">Loading your workspace…</span>
    </div>
  );
}

export function RoleLanding() {
  const { user, loading, error, refresh } = useCurrentUser();

  if (loading && !user) {
    return <RoleLandingSkeleton />;
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <SectionHeader
          title="Your workspace"
          description="We need your profile to open the right desk."
        />
        <Card className="flex flex-col items-center px-6 py-14 text-center">
          <h2 className="font-display text-heading text-ink">
            We couldn’t load your profile
          </h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-faint">
            {error ?? "The profile endpoint returned no data."}
          </p>
          <Button onClick={refresh} className="mt-5">
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  if (user.role === "ADMIN") {
    return (
      <div className="space-y-6">
        <DashboardView />
        <ReportsPanel />
      </div>
    );
  }

  if (user.role === "AGENT") {
    return <AgentQueueView />;
  }

  return <MyTicketsView />;
}
