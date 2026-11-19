"use client";

import { useActionState } from "react";
import { Button, Field, Input, Notice } from "@/components/admin/ui";
import { loginAction, type LoginState } from "@/lib/auth/actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  return (
    <form action={formAction} className="mt-10 space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state?.email ?? ""}
          autoFocus
        />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" variant="primary" className="w-full" loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
