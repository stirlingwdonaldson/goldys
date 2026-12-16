import { AppShell } from "@/components/shell/app-shell";
import { currentApiMode } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <AppShell user={user} demo={currentApiMode() === "demo"}>{children}</AppShell>;
}
