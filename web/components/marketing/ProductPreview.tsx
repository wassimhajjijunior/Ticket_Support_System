import { Clock, Lock } from "lucide-react";

import { cn } from "@/lib/utils";

type Sla = "breached" | "risk" | "ok" | "waiting" | "unassigned";

interface Row {
  id: number;
  title: string;
  project: string;
  priority: "Urgent" | "High" | "Medium";
  sla: Sla;
  due: string;
  who: string;
}

const ROWS: Row[] = [
  { id: 25, title: "Charged twice for the December invoice", project: "Billing", priority: "Urgent", sla: "breached", due: "overdue 4 h", who: "DA" },
  { id: 9, title: "500 error when saving notification preferences", project: "Web App", priority: "High", sla: "risk", due: "2 h 19 min left", who: "DA" },
  { id: 17, title: "Offline mode loses drafts", project: "Mobile App", priority: "High", sla: "ok", due: "3 h 58 min left", who: "DA" },
  { id: 2, title: "Export to CSV cuts off at 1,000 rows", project: "Web App", priority: "Medium", sla: "waiting", due: "waiting on customer", who: "LI" },
  { id: 12, title: "Scheduled report emails arrive empty", project: "Web App", priority: "High", sla: "unassigned", due: "nobody on it yet", who: "" },
];

const SLA_STYLE: Record<Sla, string> = {
  breached: "text-danger-ink",
  risk: "text-warning-ink",
  ok: "text-faint",
  waiting: "text-faint",
  unassigned: "text-brand-ink",
};

const PRIORITY_STYLE: Record<Row["priority"], string> = {
  Urgent: "bg-danger-soft text-danger-ink",
  High: "bg-warning-soft text-warning-ink",
  Medium: "border border-line text-body",
};

/** Static picture of the agent queue, drawn with the app's own tokens. */
export function ProductPreview() {
  return (
    <figure>
      <div className="relative">
        <div
          aria-hidden="true"
          className="overflow-hidden rounded-panel border border-line bg-surface shadow-float"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2 text-[13px]">
              <span className="font-semibold text-ink">My queue</span>
              <span className="rounded-[4px] bg-sunken px-1.5 py-0.5 font-mono text-[11px] text-body">5</span>
            </div>
            <span className="hidden font-mono text-[11px] text-faint sm:inline">sorted by SLA deadline</span>
          </div>
          <ul className="divide-y divide-line">
            {ROWS.map((row) => (
              <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-8 shrink-0 font-mono text-[11px] text-faint">#{row.id}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{row.title}</p>
                  <p className={cn("mt-0.5 flex items-center gap-1 text-[11px]", SLA_STYLE[row.sla])}>
                    {row.sla === "breached" || row.sla === "risk" ? (
                      <Clock className="size-3" aria-hidden="true" />
                    ) : null}
                    <span>{row.due}</span>
                    <span className="text-faint">· {row.project}</span>
                  </p>
                </div>
                <span className={cn("hidden shrink-0 rounded-[6px] px-2 py-1 text-[11px] font-medium leading-none sm:inline", PRIORITY_STYLE[row.priority])}>
                  {row.priority}
                </span>
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold",
                    row.who ? "bg-sunken text-ink-2" : "border border-dashed border-line-strong text-faint"
                  )}
                >
                  {row.who || "?"}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          aria-hidden="true"
          className="animate-rise absolute -bottom-10 -left-4 hidden w-64 rounded-card border border-line bg-surface p-3.5 shadow-lift sm:block lg:-left-10"
          style={{ animationDelay: "320ms" }}
        >
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-warning-ink">
            <Lock className="size-3" aria-hidden="true" />
            Internal note · only agents see this
          </p>
          <p className="mt-1.5 text-[12px] leading-snug text-body">
            “Duplicate charge confirmed and refunded. Replying to the customer now.”
          </p>
        </div>
      </div>

      <figcaption className="mt-6 text-center text-[12px] text-faint sm:mt-16 sm:pl-60 sm:text-right lg:pl-56">
        Titles taken from the live demo workspace you can open below.
      </figcaption>
    </figure>
  );
}
