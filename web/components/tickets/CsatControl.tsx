"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Star } from "lucide-react";

import { Button, Card, SectionHeader } from "@/components/ui/kit";
import {
  getApiErrorMessage,
  getApiErrorStatus,
  submitFeedback,
} from "@/lib/api";
import { cn } from "@/lib/utils";

import { inlineErrorClass, textareaClass } from "./form-styles";

function StarRow({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex items-center gap-1 text-warning"
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            "size-5",
            star <= value ? "fill-current" : "text-line-strong"
          )}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function CsatControl({
  ticketId,
  initialRating,
  onConflict,
}: {
  ticketId: number;
  initialRating?: number | null;
  onConflict: () => void;
}) {
  const [rating, setRating] = useState<number | null>(initialRating ?? null);
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [savedComment, setSavedComment] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);

  useEffect(() => {
    if (typeof initialRating === "number" && initialRating > 0) {
      setRating(initialRating);
    }
  }, [initialRating]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (selected < 1) {
      setError("Choose a rating from 1 to 5 stars.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const feedback = await submitFeedback(ticketId, {
        rating: selected,
        comment: comment.trim() ? comment.trim() : undefined,
      });
      setRating(feedback.rating ?? selected);
      setSavedComment(feedback.comment?.trim() || comment.trim() || null);
      setJustSubmitted(true);
    } catch (reason: unknown) {
      if (getApiErrorStatus(reason) === 409) {
        setError("This ticket has already been rated. Showing the saved rating.");
        onConflict();
      } else {
        setError(
          getApiErrorMessage(reason, "We couldn't save your rating.")
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (rating !== null) {
    return (
      <Card className="p-5 sm:p-6">
        <SectionHeader
          title="Your rating"
          description={
            justSubmitted
              ? "Thanks — your feedback is saved."
              : "You rated the resolution of this ticket."
          }
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <StarRow value={rating} label={`Rated ${rating} out of 5`} />
          <span className="text-[13px] font-semibold text-ink tabular-nums">
            {rating} / 5
          </span>
        </div>
        {savedComment ? (
          <p className="mt-3 whitespace-pre-line break-words rounded-inner border border-line bg-sunken/50 px-3.5 py-3 text-[12px] leading-relaxed text-body">
            {savedComment}
          </p>
        ) : null}
        {error ? (
          <p role="status" className="mt-3 text-[12px] text-warning">
            {error}
          </p>
        ) : null}
      </Card>
    );
  }

  const shown = hovered || selected;

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader
        title="How did we do?"
        description="Rate the resolution. This is shared with the support lead, not the agent’s queue."
      />

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <fieldset>
          <legend className="text-[13px] font-medium text-ink">
            Your rating
          </legend>
          <div className="mt-2 flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} star${star === 1 ? "" : "s"}`}
                aria-pressed={selected === star}
                disabled={submitting}
                onClick={() => {
                  setSelected(star);
                  if (error) setError(null);
                }}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                onFocus={() => setHovered(star)}
                onBlur={() => setHovered(0)}
                className="rounded-field p-1 outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
              >
                <Star
                  className={cn(
                    "size-7 transition-colors",
                    star <= shown
                      ? "fill-warning text-warning"
                      : "text-line-strong hover:text-warning"
                  )}
                  aria-hidden="true"
                />
              </button>
            ))}
            <span className="ml-2 text-[12px] text-faint">
              {selected > 0 ? `${selected} of 5` : "Pick a score"}
            </span>
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label
            htmlFor="csat-comment"
            className="text-[13px] font-medium text-ink"
          >
            Add a comment{" "}
            <span className="font-normal text-faint">(optional)</span>
          </label>
          <textarea
            id="csat-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={2000}
            placeholder="What worked, or what could we do better?"
            className={textareaClass}
          />
        </div>

        {error ? (
          <p role="alert" className={inlineErrorClass}>
            <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Sending…
              </>
            ) : (
              "Submit rating"
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}
