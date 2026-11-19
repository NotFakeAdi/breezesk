"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, Checkbox, Field, Input, Notice } from "@/components/admin/ui";
import { changePasswordAction, updateProfileAction } from "@/lib/admin/account-actions";
import { useUnsavedChanges } from "./use-unsaved-changes";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 12;

/** Display name and sign-in email. Changing the email requires the current password. */
export function ProfileForm({ initialName, initialEmail }: { initialName: string; initialEmail: string }) {
  const toast = useToast();
  const router = useRouter();
  const uid = useId();
  const [baseline, setBaseline] = useState({ name: initialName, email: initialEmail });
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const normalisedEmail = email.trim().toLowerCase();
  const emailChanged = normalisedEmail !== baseline.email;
  const dirty = name.trim() !== baseline.name || emailChanged;
  useUnsavedChanges(dirty);

  const nameError = !name.trim() ? "Enter your name." : name.trim().length > 80 ? "Keep your name to 80 characters or fewer." : null;
  const emailError = !EMAIL_RE.test(normalisedEmail) ? "Enter a valid email address." : null;
  const passwordError = emailChanged && !password ? "Enter your current password to change your email." : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    if (nameError || emailError || passwordError) return;
    startSaving(async () => {
      const res = await updateProfileAction({
        name,
        email: normalisedEmail,
        currentPassword: emailChanged ? password : undefined,
      });
      if (!res.ok) {
        setError(res.error);
        toast.show(res.error, "error");
        return;
      }
      setBaseline(res.data);
      setName(res.data.name);
      setEmail(res.data.email);
      setPassword("");
      setSubmitted(false);
      toast.show(emailChanged ? "Profile saved. Use your new email next time you sign in." : "Profile saved", "success");
      router.refresh(); // the sidebar shows your name
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Field label="Display name" htmlFor={`${uid}-name`} error={submitted ? nameError : null} hint="Shown in the admin.">
        <Input
          id={`${uid}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          aria-invalid={(submitted && !!nameError) || undefined}
          maxLength={120}
        />
      </Field>
      <Field
        label="Email"
        htmlFor={`${uid}-email`}
        error={submitted ? emailError : null}
        hint="You sign in with this address. It is stored in lower case."
      >
        <Input
          id={`${uid}-email`}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          spellCheck={false}
          aria-invalid={(submitted && !!emailError) || undefined}
        />
      </Field>
      {emailChanged ? (
        <Field
          label="Current password"
          htmlFor={`${uid}-current`}
          error={submitted ? passwordError : null}
          hint="Required to change the email you sign in with."
        >
          <Input
            id={`${uid}-current`}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            aria-invalid={(submitted && !!passwordError) || undefined}
          />
        </Field>
      ) : null}
      <div className="flex flex-wrap items-center gap-3 border-t border-rule-soft pt-5">
        <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
          Save profile
        </Button>
        {dirty ? (
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => {
              setName(baseline.name);
              setEmail(baseline.email);
              setPassword("");
              setSubmitted(false);
              setError(null);
            }}
          >
            Discard
          </Button>
        ) : null}
        <span aria-live="polite" className="text-sm">
          {dirty ? (
            <span className="flex items-center gap-2">
              <span aria-hidden className="inline-block size-2 bg-accent" />
              Unsaved changes
            </span>
          ) : null}
        </span>
      </div>
    </form>
  );
}

/** Current + new password. On success every other session is signed out. */
export function PasswordForm({ email }: { email: string }) {
  const toast = useToast();
  const uid = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const dirty = !!(current || next || confirm);
  useUnsavedChanges(dirty, "Your new password has not been saved. Leave this page anyway?");

  const longEnough = next.length >= MIN_PASSWORD;
  const matches = !!next && next === confirm;
  const errors = {
    current: !current ? "Enter your current password." : null,
    next: !next ? "Enter a new password." : !longEnough ? `Use at least ${MIN_PASSWORD} characters.` : null,
    confirm: !confirm ? "Repeat the new password." : !matches ? "The passwords do not match." : null,
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    setSuccess(null);
    if (errors.current || errors.next || errors.confirm) return;
    startSaving(async () => {
      const res = await changePasswordAction({ currentPassword: current, newPassword: next, confirmPassword: confirm });
      if (!res.ok) {
        setError(res.error);
        toast.show(res.error, "error");
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setSubmitted(false);
      const message = res.data.signedOut
        ? `Password changed. ${res.data.signedOut} other session${res.data.signedOut === 1 ? " was" : "s were"} signed out.`
        : "Password changed. This device stays signed in.";
      setSuccess(message);
      toast.show(message, "success");
    });
  }

  const type = show ? "text" : "password";
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {/* Lets password managers associate the new password with the right account. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {success ? <Notice tone="success">{success}</Notice> : null}
      <Field label="Current password" htmlFor={`${uid}-current`} error={submitted ? errors.current : null}>
        <Input
          id={`${uid}-current`}
          type={type}
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoComplete="current-password"
          aria-invalid={(submitted && !!errors.current) || undefined}
        />
      </Field>
      <Field
        label="New password"
        htmlFor={`${uid}-new`}
        error={submitted ? errors.next : null}
        hint={`At least ${MIN_PASSWORD} characters. Under 16 characters, mix at least three of: lower case, upper case, digits, symbols. A long passphrase is best.`}
        aside={next ? `${next.length} characters` : undefined}
      >
        <Input
          id={`${uid}-new`}
          type={type}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          autoComplete="new-password"
          aria-invalid={(submitted && !!errors.next) || undefined}
          maxLength={256}
        />
      </Field>
      <Field label="Repeat new password" htmlFor={`${uid}-confirm`} error={submitted ? errors.confirm : null}>
        <Input
          id={`${uid}-confirm`}
          type={type}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          aria-invalid={(submitted && !!errors.confirm) || undefined}
          maxLength={256}
        />
      </Field>
      <Checkbox label="Show passwords" checked={show} onChange={(e) => setShow(e.target.checked)} />
      <div className="flex flex-wrap items-center gap-3 border-t border-rule-soft pt-5">
        <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
          Change password
        </Button>
        <span className="text-[0.8125rem] text-muted">Other devices will be signed out. This one stays signed in.</span>
      </div>
    </form>
  );
}
