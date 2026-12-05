import { Panel } from "@/components/ui";
import { ThemeSwitch } from "@/components/ThemeToggle";

export default function AppearancePage() {
  return (
    <Panel title="Appearance" description="Choose light or dark colors for EchoSense.">
      <ThemeSwitch />
    </Panel>
  );
}
