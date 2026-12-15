"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ErrorState } from "@/components/states/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { loginHref } from "@/lib/auth-redirect";
import { useCurrentUser } from "./current-user-provider";

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, status, error, refresh } = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();
  const demoBuild = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const mustChangePassword =
    status === "authenticated" && user?.mustChangePassword === true && pathname !== "/change-password";

  useEffect(() => {
    if (status === "unauthenticated") router.replace(loginHref(pathname));
  }, [status, pathname, router]);

  useEffect(() => {
    if (mustChangePassword) router.replace("/change-password");
  }, [mustChangePassword, router]);

  if (mustChangePassword) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4" aria-busy="true">
        <span className="sr-only">Opening the password change…</span>
        <Skeleton className="h-10 w-48" />
      </main>
    );
  }

  if (status === "authenticated" || (status === "error" && demoBuild)) return <>{children}</>;

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md">
          <ErrorState
            title="Couldn't reach Goldy's"
            message={error?.message ?? "We couldn't check whether you're signed in."}
            correlationId={error?.correlationId}
            onRetry={refresh}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4" aria-busy="true">
      <span className="sr-only">Checking your sign-in…</span>
      <Skeleton className="h-10 w-48" />
    </main>
  );
}
