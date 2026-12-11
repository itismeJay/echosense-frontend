"use client";

import { TabLinks } from "@/components/ui";

/** People | Waiting for approval (self-signups). */
export default function PeopleTabs({ current, pendingCount }: { current: "/people" | "/people/pending"; pendingCount?: number }) {
  return (
    <TabLinks
      label="People"
      current={current}
      tabs={[
        { href: "/people", label: "People" },
        { href: "/people/pending", label: "Waiting for approval", count: pendingCount || undefined },
      ]}
    />
  );
}
