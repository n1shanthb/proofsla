"use client";

import { Suspense } from "react";
import { GuidedReplay } from "@/components/demo/GuidedReplay";
import { LiveScenarioRunner } from "@/components/demo/LiveScenarioRunner";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { isRecordedHostMode } from "@/lib/runtime";

export default function DemoPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<LoadingSkeleton label="Loading guided demo…" />}>
        <GuidedReplay />
      </Suspense>
      {isRecordedHostMode() ? null : <LiveScenarioRunner />}
    </div>
  );
}
