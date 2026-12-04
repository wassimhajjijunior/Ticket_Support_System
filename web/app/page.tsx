import type { Metadata } from "next";

import { RoleLanding } from "@/components/landing/RoleLanding";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function Page() {
  return <RoleLanding />;
}
