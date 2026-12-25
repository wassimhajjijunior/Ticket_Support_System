"use client";

import { UserProvider } from "@/lib/current-user";
import { AppSidebar } from "./AppSidebar";
import { DemoBar } from "./DemoBar";
import { MobileNav } from "./MobileNav";
import { Topbar } from "./Topbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <div className="min-h-dvh md:pl-60">
        <AppSidebar />

        <div className="flex min-h-dvh min-w-0 flex-col">
          <DemoBar />
          <Topbar />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full min-w-0 max-w-[1360px] flex-1 px-4 pb-28 pt-5 outline-none md:px-6 md:pb-10 md:pt-6"
          >
            {children}
          </main>
        </div>
      </div>

      <MobileNav />
    </UserProvider>
  );
}
