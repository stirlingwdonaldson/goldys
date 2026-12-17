import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { currentApiMode } from "@/lib/api/server";
import { changePasswordHref } from "@/lib/account/password";
import { REQUEST_PATH_HEADER } from "@/lib/auth/redirect";
import { requireUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.mustChangePassword) redirect(changePasswordHref((await headers()).get(REQUEST_PATH_HEADER)));
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  return <AppShell user={user} demo={currentApiMode() === "demo"} sidebarOpen={sidebarOpen}>{children}</AppShell>;
}
