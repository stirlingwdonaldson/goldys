import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/app-shell";
import { currentApiMode } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  return <AppShell user={user} demo={currentApiMode() === "demo"} sidebarOpen={sidebarOpen}>{children}</AppShell>;
}
