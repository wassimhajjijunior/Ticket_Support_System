"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button, Field, Input } from "@/components/ui/kit";
import { getApiErrorMessage, persistSession, signupWorkspace } from "@/lib/api";
import { ROUTES } from "@/lib/routes";

interface Values {
  companyName: string;
  username: string;
  email: string;
  password: string;
}

type Errors = Partial<Record<keyof Values, string>>;

const FIELDS: (keyof Values)[] = ["companyName", "username", "email", "password"];

/** Same rules as the backend's slugify, so the preview matches what gets created. */
function previewSlug(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-+|-+$)/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return slug || "your-company";
}

function validate(values: Values): Errors {
  const errors: Errors = {};
  const company = values.companyName.trim();
  if (company.length < 2) errors.companyName = "Enter your company or team name (2 characters or more).";
  const username = values.username.trim();
  if (username.length < 3) errors.username = "Pick a username of 3 characters or more.";
  else if (/\s/.test(username)) errors.username = "Usernames can’t contain spaces.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (values.password.length < 8) errors.password = "Use at least 8 characters.";
  return errors;
}

export default function SignupPage() {
  const [values, setValues] = useState<Values>({ companyName: "", username: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const refs = useRef<Partial<Record<keyof Values, HTMLInputElement | null>>>({});

  const slug = useMemo(() => previewSlug(values.companyName), [values.companyName]);

  const update = (key: keyof Values, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (touched[key]) setErrors(validate(next));
  };

  const blur = (key: keyof Values) => {
    setTouched((current) => ({ ...current, [key]: true }));
    setErrors(validate(values));
  };

  const shown = (key: keyof Values) => (touched[key] ? errors[key] : undefined);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setTouched({ companyName: true, username: true, email: true, password: true });
    const firstInvalid = FIELDS.find((key) => nextErrors[key]);
    if (firstInvalid) {
      refs.current[firstInvalid]?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const { token } = await signupWorkspace({
        companyName: values.companyName.trim(),
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      persistSession(token);
      window.location.assign(ROUTES.app);
    } catch (reason: unknown) {
      setFormError(getApiErrorMessage(reason, "We couldn’t create the workspace. Please try again."));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Create a workspace"
      headline="Your own help desk in under a minute."
      description="You become the admin. SLA targets come pre-set, a General project is ready, and your customers get their own portal link."
    >
      <div>
        <h2 className="font-display text-title text-ink">Create your workspace</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-body">
          Prefer to look around first?{" "}
          <Link href={`${ROUTES.home}#demo`} className="font-medium text-brand-ink hover:underline">
            Open the live demo
          </Link>
          .
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-field border border-danger/25 bg-danger-soft px-3.5 py-3 text-[13px] leading-snug text-danger-ink"
        >
          <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
          {formError}
        </div>
      ) : null}

      <form onSubmit={submit} noValidate className="mt-6 space-y-4" aria-label="Create a workspace">
        <Field
          label="Company or team name"
          required
          error={shown("companyName")}
          hint={shown("companyName") ? undefined : `Customer portal: /p/${slug}`}
        >
          <Input
            ref={(node) => { refs.current.companyName = node; }}
            name="organization"
            autoComplete="organization"
            placeholder="Acme Support"
            value={values.companyName}
            onChange={(event) => update("companyName", event.target.value)}
            onBlur={() => blur("companyName")}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your username" required error={shown("username")}>
            <Input
              ref={(node) => { refs.current.username = node; }}
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="jane"
              value={values.username}
              onChange={(event) => update("username", event.target.value)}
              onBlur={() => blur("username")}
            />
          </Field>
          <Field label="Work email" required error={shown("email")}>
            <Input
              ref={(node) => { refs.current.email = node; }}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="jane@acme.com"
              value={values.email}
              onChange={(event) => update("email", event.target.value)}
              onBlur={() => blur("email")}
            />
          </Field>
        </div>
        <Field
          label="Password"
          required
          error={shown("password")}
          hint={shown("password") ? undefined : "At least 8 characters."}
        >
          <PasswordField
            ref={(node) => { refs.current.password = node; }}
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={(event) => update("password", event.target.value)}
            onBlur={() => blur("password")}
          />
        </Field>

        <Button type="submit" disabled={submitting} className="mt-2 w-full">
          {submitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Creating your workspace…
            </>
          ) : (
            "Create workspace"
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-[14px] text-faint">
        Already have an account?{" "}
        <Link href={ROUTES.login} prefetch={false} className="font-medium text-brand-ink hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
