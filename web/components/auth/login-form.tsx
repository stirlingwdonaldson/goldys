import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export type LoginFailure = "invalid" | "unavailable";

const FAILURE_MESSAGES: Record<LoginFailure, string> = {
  invalid: "Invalid email or password.",
  unavailable: "Couldn't reach Goldy's. Try again shortly.",
};

export function LoginForm({ next, failure }: { next: string | null; failure: LoginFailure | null }) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Use your work email and password.</CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" action="/auth/login">
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="login-email">Email</FieldLabel>
              <Input id="login-email" name="email" type="email" autoComplete="email" required />
            </Field>
            <Field data-invalid={failure ? true : undefined}>
              <FieldLabel htmlFor="login-password">Password</FieldLabel>
              <Input id="login-password" name="password" type="password" autoComplete="current-password" required
                aria-invalid={failure ? true : undefined} />
              {failure ? <FieldError>{FAILURE_MESSAGES[failure]}</FieldError> : null}
            </Field>
            <Button type="submit">Sign in</Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
