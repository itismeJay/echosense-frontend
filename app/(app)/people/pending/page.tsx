"use client";

import { useState } from "react";
import PeopleTabs from "@/components/people/PeopleTabs";
import PendingSignups from "@/components/people/PendingSignups";
import { Page, PageHeader } from "@/components/ui";

export default function PendingPeoplePage() {
  const [count, setCount] = useState<number | undefined>(undefined);
  return (
    <Page>
      <PageHeader
        title="People"
        description="Teachers and counselors who signed up with your school code. Approve them to let them in."
      />
      <PeopleTabs current="/people/pending" pendingCount={count} />
      <PendingSignups onCount={setCount} />
    </Page>
  );
}
