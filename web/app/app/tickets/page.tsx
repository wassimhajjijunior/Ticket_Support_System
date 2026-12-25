import type { Metadata } from "next";
import { Suspense } from "react";

import { TicketQueueView } from "@/components/tickets/TicketQueueView";

export const metadata: Metadata = {
  title: "Tickets",
};

export default function Page() {
  return (
    <Suspense>
      <TicketQueueView />
    </Suspense>
  );
}
