import { redirect } from "next/navigation";
import { LoginForm, type LoginFailure } from "@/components/auth/login-form";
import { getApi } from "@/lib/api/server";
import { nextPath } from "@/lib/auth/redirect";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = single(params.next);
  if (await (await getApi()).currentUser()) redirect(nextPath(next));
  const error = single(params.error);
  const failure: LoginFailure | null = error === "invalid" || error === "unavailable" ? error : null;
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <LoginForm next={next ? nextPath(next) : null} failure={failure} />
    </main>
  );
}
