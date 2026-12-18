import type { Metadata } from "next";
import type { SearchParams } from "nuqs/server";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { nextPath } from "@/lib/auth/redirect";
import { requireUser } from "@/lib/auth/session";
import { loadPasswordState } from "@/lib/url-state/settings";

export const metadata: Metadata = { title: "Change password" };

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const { error, next } = loadPasswordState(await searchParams);
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <ChangePasswordForm forced={user.mustChangePassword} next={nextPath(next)} problem={error} />
    </main>
  );
}
