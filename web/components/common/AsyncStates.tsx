import { AlertTriangle, RefreshCw } from "lucide-react";

import { Button, Card } from "@/components/ui/kit";
import { cn } from "@/lib/utils";

export function ErrorStateCard({
  title,
  message,
  onRetry,
  className,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center px-6 py-14 text-center",
        className
      )}
    >
      <span className="grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-display text-heading text-ink">{title}</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-faint">
        {message}
      </p>
      <Button onClick={onRetry} className="mt-5">
        <RefreshCw className="size-4" aria-hidden="true" />
        Try again
      </Button>
    </Card>
  );
}

export function RetryBanner({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-inner border border-danger/20 bg-danger-soft px-4 py-3 text-[12px] text-danger",
        className
      )}
    >
      <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{message}</span>
      <Button variant="ghost" size="sm" onClick={onRetry}>
        <RefreshCw className="size-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}
