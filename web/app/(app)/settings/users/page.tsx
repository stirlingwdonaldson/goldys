import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { SectionStatusView } from "@/components/states/section-status";
import { UsersNotice } from "@/components/settings/settings-notice";
import { AddUserButton, UsersTable } from "@/components/settings/users-table";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import { settle } from "@/lib/settings/load";
import { loadUsersResult } from "@/lib/url-state/settings";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { users: result } = loadUsersResult(await searchParams);
  const users = await settle((await getApi()).listUsers());
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <nav aria-label="Breadcrumb" className="-mb-4 text-sm text-muted-foreground">
        <Link href="/settings" className="hover:text-foreground">Settings</Link>
      </nav>
      <PageHeader title="Users" action={users.kind === "ok" ? <AddUserButton /> : undefined} />
      <UsersNotice result={result} />
      {users.kind === "ok"
        ? <UsersTable users={users.value} />
        : <SectionStatusView status={users.kind === "denied" ? { kind: "denied", what: "user accounts" } : { kind: "error", what: "user accounts" }} />}
    </div>
  );
}
