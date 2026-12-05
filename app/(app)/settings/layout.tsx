"use client";

import { usePathname } from "next/navigation";
import { Page, PageHeader, TabLinks } from "@/components/ui";
import { useSettingsMode } from "@/components/settings/shared";
import { accessRoleOf } from "@/lib/access";
import { useCurrentUser } from "@/lib/auth";
import { useSchoolScope } from "@/lib/school-scope";

const SCHOOL_TABS = [
  { href: "/settings", label: "Notifications" },
  { href: "/settings/hours", label: "School hours" },
  { href: "/settings/sensitivity", label: "Sensitivity" },
  { href: "/settings/words", label: "Monitored words" },
  { href: "/settings/appearance", label: "Appearance" },
];

const PERSONAL_TABS = [
  { href: "/settings", label: "Notifications" },
  { href: "/settings/appearance", label: "Appearance" },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mode = useSettingsMode();
  const scope = useSchoolScope();
  const user = useCurrentUser();
  const isAdmin = ["admin", "super_admin"].includes(accessRoleOf(user) ?? "");

  if (mode === "platform") {
    if (pathname === "/settings/appearance") {
      return (
        <Page>
          <PageHeader title="Appearance" description="Choose light or dark colors for EchoSense." />
          {children}
        </Page>
      );
    }
    const words = pathname === "/settings/words";
    return (
      <Page>
        <PageHeader
          title={words ? "Monitored words" : "Detection settings"}
          description={
            words
              ? "The EchoSense word list every school starts from. Schools can turn words off or add their own."
              : "How classroom devices detect possible bullying. Each school sets its own alerts, hours and sensitivity."
          }
        />
        {children}
      </Page>
    );
  }

  if (!isAdmin) {
    return (
      <Page>
        <PageHeader
          title="Settings"
          description={
            accessRoleOf(user) === "counselor"
              ? "Choose which alerts notify your phone and when a room needs attention."
              : "Choose which alerts notify your phone."
          }
        />
        <TabLinks
          label="Settings"
          current={pathname === "/settings/appearance" ? "/settings/appearance" : "/settings"}
          tabs={PERSONAL_TABS}
        />
        {children}
      </Page>
    );
  }

  const current = SCHOOL_TABS.find((tab) => tab.href !== "/settings" && pathname.startsWith(tab.href))?.href ?? "/settings";
  return (
    <Page>
      <PageHeader
        title="Settings"
        description={
          scope
            ? `Phone alerts, school hours and monitored words for ${scope.name}.`
            : "Phone alerts, school hours and monitored words for your school."
        }
      />
      <TabLinks label="Settings" current={current} tabs={SCHOOL_TABS} />
      {(mode === "school" || pathname === "/settings/appearance") && children}
    </Page>
  );
}
