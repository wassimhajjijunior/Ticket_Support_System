import type { Metadata } from "next";

import { PortalJoin } from "@/components/auth/PortalJoin";

export const metadata: Metadata = { title: "Customer portal" };

export default async function PortalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PortalJoin slug={slug} />;
}
