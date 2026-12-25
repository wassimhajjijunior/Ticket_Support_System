"use client";

import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { PasswordField } from "@/components/auth/PasswordField";
import { selectClass } from "@/components/tickets/form-styles";
import { Button, Field, Input, Modal } from "@/components/ui/kit";
import { createTeammate, getApiErrorMessage, type CreateTeammatePayload } from "@/lib/api";

type Values = Omit<CreateTeammatePayload, "role"> & { role: CreateTeammatePayload["role"] };
type Errors = Partial<Record<keyof Values, string>>;

const EMPTY: Values = { username: "", email: "", password: "", role: "AGENT" };

function validate(values: Values): Errors {
  const errors: Errors = {};
  const username = values.username.trim();
  if (username.length < 3) errors.username = "3 characters or more.";
  else if (/\s/.test(username)) errors.username = "No spaces.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (values.password.length < 8) errors.password = "At least 8 characters.";
  return errors;
}

export function AddTeammateModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const close = (next: boolean) => {
    if (saving) return;
    onOpenChange(next);
    if (!next) {
      setValues(EMPTY);
      setErrors({});
      setFormError(null);
    }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const created = await createTeammate({
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
      });
      toast.success(`${created.username} can sign in now`, {
        description: "Share the password with them privately. They can change their profile in Settings.",
      });
      setSaving(false);
      close(false);
      onCreated();
    } catch (reason: unknown) {
      setFormError(getApiErrorMessage(reason, "We couldn’t add this teammate."));
      setSaving(false);
    }
  };

  const set = (key: keyof Values, value: string) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <Modal
      open={open}
      onOpenChange={close}
      title="Add a teammate"
      description="Agents work the queue. Admins also manage SLA targets, reports and the team."
    >
      <form id="add-teammate" onSubmit={submit} noValidate className="space-y-4">
        {formError ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-field border border-danger/25 bg-danger-soft px-3 py-2.5 text-[13px] text-danger-ink"
          >
            <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
            {formError}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username" required error={errors.username}>
            <Input
              name="username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={values.username}
              onChange={(event) => set("username", event.target.value)}
            />
          </Field>
          <Field label="Role" required>
            <select
              name="role"
              value={values.role}
              onChange={(event) => set("role", event.target.value)}
              className={selectClass}
            >
              <option value="AGENT">Agent</option>
              <option value="ADMIN">Admin</option>
            </select>
          </Field>
        </div>
        <Field label="Email" required error={errors.email}>
          <Input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={values.email}
            onChange={(event) => set("email", event.target.value)}
          />
        </Field>
        <Field
          label="Temporary password"
          required
          error={errors.password}
          hint={errors.password ? undefined : "At least 8 characters. You’ll share it with them."}
        >
          <PasswordField
            name="new-teammate-password"
            autoComplete="new-password"
            value={values.password}
            onChange={(event) => set("password", event.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => close(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Adding…
              </>
            ) : (
              "Add teammate"
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
