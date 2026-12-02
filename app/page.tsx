import { AppShell } from "@/components/AppShell";
import { TopBar } from "@/components/TopBar";

export default function Home() {
  return (
    <AppShell tabs>
      <TopBar title="Matcha Co." brand />
    </AppShell>
  );
}
