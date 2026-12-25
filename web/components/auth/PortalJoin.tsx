"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button, Field, Input, Skeleton } from "@/components/ui/kit";
import {
  fetchPublicOrg,
  getApiErrorMessage,
  getApiErrorStatus,
  loginRequest,
  persistSession,
  registerRequest,
} from "@/lib/api";
import { ROUTES } from "@/lib/routes";
import { useApi } from "@/lib/use-api";

interface Values {
  username: string;
  email: string;
  password: string;
}

type Errors = Partial<Record<keyof Values, string>>;

const FIELDS: (keyof Values)[] = ["username", "email", "password"];
const DEMO_SLUG = "demo";

function validate(values: Values): Errors {
  const errors: Errors = {};
  const username = values.username.trim();
  if (username.length < 3) errors.username = "Pick a username of 3 characters or more.";
  else if (/\s/.test(username)) errors.username = "Usernames can’t contain spaces.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (values.password.length < 8) errors.password = "Use at least 8 characters.";
  return errors;
}

function CenteredMessage({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-serif text-[40px] font-normal leading-tight text-ink">{title}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-body">{body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}

export function PortalJoin({ slug }: { slug: string }) {
  const [notFound, setNotFound] = useState(false);
  const load = useCallback(async () => {
    try {
      return await fetchPublicOrg(slug);
    } catch (reason: unknown) {
      if (getApiErrorStatus(reason) === 404) setNotFound(true);
      throw reason;
    }
  }, [slug]);
  const { data: org, error, loading, refetch } = useApi(load);

  const [values, setValues] = useState<Values>({ username: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const refs = useRef<Partial<Record<keyof Values, HTMLInputElement | null>>>({});

  if (notFound) {
    return (
      <CenteredMessage
        title="No portal at this address"
        body={`We couldn’t find a workspace called “${slug}”. Check the link your support team sent you.`}
      >
        <Button asChild variant="secondary">
          <Link href={ROUTES.home}>Go to the Relay home page</Link>
        </Button>
      </CenteredMessage>
    );
  }

  if (error && !org) {
    return (
      <CenteredMessage title="The portal didn’t load" body={error}>
        <Button onClick={refetch}>Try again</Button>
      </CenteredMessage>
    );
  }

  if (loading || !org) {
    return (
      <main role="status" aria-label="Loading the portal" className="grid min-h-dvh place-items-center">
        <Skeleton className="h-[480px] w-[min(92vw,1080px)] rounded-panel" />
      </main>
    );
  }

  if (org.slug === DEMO_SLUG) {
    return (
      <CenteredMessage
        title="This is the live demo’s portal"
        body="Sign-ups are closed in the shared demo. Open it as the demo customer instead, or create your own workspace to get a real portal."
      >
        <Button asChild>
          <Link href={`${ROUTES.home}#demo`}>Open the live demo</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={ROUTES.signup}>Create a workspace</Link>
        </Button>
      </CenteredMessage>
    );
  }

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
    setTouched({ username: true, email: true, password: true });
    const firstInvalid = FIELDS.find((key) => nextErrors[key]);
    if (firstInvalid) {
      refs.current[firstInvalid]?.focus();
      return;
    }

    setSubmitting(true);
    const username = values.username.trim();
    try {
      await registerRequest({
        username,
        email: values.email.trim(),
        password: values.password,
        orgSlug: org.slug,
      });
      const { token } = await loginRequest(username, values.password);
      persistSession(token);
      window.location.assign(ROUTES.app);
    } catch (reason: unknown) {
      setFormError(getApiErrorMessage(reason, "We couldn’t create your account. Please try again."));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow={`${org.name} · Support`}
      headline={`Get help from ${org.name}.`}
      description="Open a request, follow every reply in one place, and rate the answer when it’s solved."
    >
      <div>
        <h2 className="font-display text-title text-ink">Create your account</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-body">
          Already have one?{" "}
          <Link
            href={`${ROUTES.login}?from=${encodeURIComponent(ROUTES.app)}`}
            prefetch={false}
            className="font-medium text-brand-ink hover:underline"
          >
            Sign in
          </Link>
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

      <form onSubmit={submit} noValidate className="mt-6 space-y-4" aria-label={`Create an account with ${org.name}`}>
        <Field label="Username" required error={shown("username")}>
          <Input
            ref={(node) => { refs.current.username = node; }}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={values.username}
            onChange={(event) => update("username", event.target.value)}
            onBlur={() => blur("username")}
          />
        </Field>
        <Field label="Email" required error={shown("email")}>
          <Input
            ref={(node) => { refs.current.email = node; }}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => update("email", event.target.value)}
            onBlur={() => blur("email")}
          />
        </Field>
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
              Creating your account…
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
