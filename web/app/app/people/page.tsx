import type { Metadata } from "next";

import { ClientsView } from "@/components/people/ClientsView";

export const metadata: Metadata = {
  title: "People",
};

export default function Page() {
  return <ClientsView />;
}
