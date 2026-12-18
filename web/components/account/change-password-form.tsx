import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MIN_PASSWORD_LENGTH } from "@/lib/account/password";
import type { PasswordProblem } from "@/lib/url-state/settings";

const PROBLEMS: Record<PasswordProblem, { field: "current" | "new" | "confirm" | "form"; text: string }> = {
  short: { field: "new", text: `Use at least ${MIN_PASSWORD_LENGTH} characters.` },
  mismatch: { field: "confirm", text: "The new passwords don't match." },
  rejected: { field: "form", text: "Not changed. Check your current password, and choose one you haven't used before." },
  unavailable: { field: "form", text: "Couldn't reach Goldy's. Try again shortly." },
};

export function ChangePasswordForm({ forced, next, problem }: {
  forced: boolean;
  next: string;
  problem: PasswordProblem | null;
}) {
  const failed = problem ? PROBLEMS[problem] : null;
  const invalid = (field: "current" | "new" | "confirm") => failed?.field === field || undefined;
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{forced ? "Choose a new password" : "Change password"}</CardTitle>
        {forced ? <CardDescription>Replace the temporary password you were given.</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <form method="post" action="/auth/change-password">
          <input type="hidden" name="next" value={next} />
          <FieldGroup>
            <Field data-invalid={invalid("current")}>
              <FieldLabel htmlFor="current-password">{forced ? "Temporary password" : "Current password"}</FieldLabel>
              <Input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required />
            </Field>
            <Field data-invalid={invalid("new")}>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <Input id="new-password" name="newPassword" type="password" autoComplete="new-password" required
                minLength={MIN_PASSWORD_LENGTH} aria-invalid={invalid("new")} aria-describedby="new-password-hint" />
              {failed?.field === "new"
                ? <FieldError>{failed.text}</FieldError>
                : <FieldDescription id="new-password-hint">At least {MIN_PASSWORD_LENGTH} characters.</FieldDescription>}
            </Field>
            <Field data-invalid={invalid("confirm")}>
              <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
              <Input id="confirm-password" name="confirmation" type="password" autoComplete="new-password" required
                minLength={MIN_PASSWORD_LENGTH} aria-invalid={invalid("confirm")} />
              {failed?.field === "confirm" ? <FieldError>{failed.text}</FieldError> : null}
            </Field>
            {failed?.field === "form" ? <FieldError>{failed.text}</FieldError> : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Change password</Button>
              {forced
                ? <Button type="submit" variant="ghost" form="sign-out">Sign out</Button>
                : <Link href={next} className={buttonVariants({ variant: "ghost" })}>Cancel</Link>}
            </div>
          </FieldGroup>
        </form>
        {forced ? <form id="sign-out" method="post" action="/auth/logout" hidden /> : null}
      </CardContent>
    </Card>
  );
}
