"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

import { ErrorStateCard, RetryBanner } from "@/components/common/AsyncStates";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PriorityPill,
  SectionHeader,
  Skeleton,
} from "@/components/ui/kit";
import {
  fetchSlaPolicies,
  getApiErrorMessage,
  updateSlaPolicy,
} from "@/lib/api";
import { formatMinutes } from "@/lib/format";
import {
  PRIORITY_ORDER,
  type SlaPolicyDto,
  type TicketPriority,
} from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface RowValues {
  firstResponseMinutes: string;
  resolutionMinutes: string;
}

type FormState = Partial<Record<TicketPriority, RowValues>>;
type ErrorState = Partial<Record<TicketPriority, string>>;

function PolicySkeleton() {
  return (
    <div role="status" aria-label="Loading SLA policies" className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-[168px] rounded-inner" />
        ))}
      </div>
      <span className="sr-only">Loading SLA policies…</span>
    </div>
  );
}

export function SlaPolicySection() {
  const load = useCallback(() => fetchSlaPolicies(), []);
  const { data, error, loading, refetch } = useApi(load);

  const [policies, setPolicies] = useState<SlaPolicyDto[]>([]);
  const [form, setForm] = useState<FormState>({});
  const [fieldErrors, setFieldErrors] = useState<ErrorState>({});
  const [saving, setSaving] = useState<TicketPriority | null>(null);
  const [saved, setSaved] = useState<TicketPriority | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    const ordered = [...data].sort(
      (a, b) =>
        PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)
    );
    setPolicies(ordered);
    const next: FormState = {};
    for (const policy of ordered) {
      next[policy.priority] = {
        firstResponseMinutes: String(policy.firstResponseMinutes),
        resolutionMinutes: String(policy.resolutionMinutes),
      };
    }
    setForm(next);
  }, [data]);

  const setValue = (
    priority: TicketPriority,
    key: keyof RowValues,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      [priority]: {
        firstResponseMinutes:
          current[priority]?.firstResponseMinutes ?? "",
        resolutionMinutes: current[priority]?.resolutionMinutes ?? "",
        [key]: value,
      },
    }));
    setFieldErrors((current) => ({ ...current, [priority]: undefined }));
    setSaved(null);
  };

  const handleSave = async (policy: SlaPolicyDto) => {
    if (saving) return;
    const row = form[policy.priority];
    if (!row) return;

    const first = Number(row.firstResponseMinutes);
    const resolution = Number(row.resolutionMinutes);

    if (
      !Number.isInteger(first) ||
      first < 1 ||
      !Number.isInteger(resolution) ||
      resolution < 1
    ) {
      setFieldErrors((current) => ({
        ...current,
        [policy.priority]:
          "Enter whole numbers of minutes, at least 1 for each target.",
      }));
      return;
    }

    setSaving(policy.priority);
    setFormError(null);
    setSaved(null);
    try {
      const updated = await updateSlaPolicy(policy.priority, {
        firstResponseMinutes: first,
        resolutionMinutes: resolution,
      });
      setPolicies((current) =>
        current.map((item) =>
          item.priority === policy.priority ? updated : item
        )
      );
      setForm((current) => ({
        ...current,
        [policy.priority]: {
          firstResponseMinutes: String(updated.firstResponseMinutes),
          resolutionMinutes: String(updated.resolutionMinutes),
        },
      }));
      setSaved(policy.priority);
    } catch (reason: unknown) {
      setFormError(
        getApiErrorMessage(reason, "We couldn’t save this policy.")
      );
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader
        title="SLA policies"
        description="First-response and resolution targets in minutes. Changes apply to new tickets; existing tickets keep the target they were created with."
      />

      <div className="mt-5">
        {loading && !data ? (
          <PolicySkeleton />
        ) : error && !data ? (
          <ErrorStateCard
            title="We couldn’t load the SLA policies"
            message={error}
            onRetry={refetch}
            className="border-0 shadow-none"
          />
        ) : policies.length === 0 ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="No policies configured"
            description="Seed the four priority policies to start tracking response time."
          />
        ) : (
          <>
            {error ? (
              <RetryBanner
                message={`Policies may be out of date. ${error}`}
                onRetry={refetch}
                className="mb-4"
              />
            ) : null}
            {formError ? (
              <div
                role="alert"
                className="mb-4 rounded-inner border border-danger/20 bg-danger-soft px-4 py-3 text-[12px] text-danger"
              >
                {formError}
              </div>
            ) : null}

            <form className="grid gap-3 lg:grid-cols-2" noValidate>
              {policies.map((policy) => {
                const row = form[policy.priority];
                const rowError = fieldErrors[policy.priority];
                const isSaving = saving === policy.priority;

                return (
                  <div
                    key={policy.priority}
                    className="rounded-inner border border-line bg-sunken/40 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <PriorityPill priority={policy.priority} />
                      {saved === policy.priority ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Saved
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Field
                        label="First response"
                        hint={
                          row
                            ? formatMinutes(Number(row.firstResponseMinutes))
                            : undefined
                        }
                        error={rowError}
                      >
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          value={row?.firstResponseMinutes ?? ""}
                          onChange={(event) =>
                            setValue(
                              policy.priority,
                              "firstResponseMinutes",
                              event.target.value
                            )
                          }
                          aria-label={`${policy.priority} first response target in minutes`}
                        />
                      </Field>
                      <Field
                        label="Resolution"
                        hint={
                          row
                            ? formatMinutes(Number(row.resolutionMinutes))
                            : undefined
                        }
                      >
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          value={row?.resolutionMinutes ?? ""}
                          onChange={(event) =>
                            setValue(
                              policy.priority,
                              "resolutionMinutes",
                              event.target.value
                            )
                          }
                          aria-label={`${policy.priority} resolution target in minutes`}
                        />
                      </Field>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="text-[11px] text-faint">
                        {policy.updatedAt
                          ? `Updated ${new Date(policy.updatedAt).toLocaleDateString()}`
                          : "Minute targets"}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleSave(policy)}
                        disabled={saving !== null}
                      >
                        {isSaving ? (
                          <>
                            <Loader2
                              className="animate-spin"
                              aria-hidden="true"
                            />
                            Saving…
                          </>
                        ) : (
                          "Save"
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </form>
          </>
        )}
      </div>
    </Card>
  );
}
