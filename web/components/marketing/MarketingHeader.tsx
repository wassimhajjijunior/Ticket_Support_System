import Link from "next/link";

import { BrandLockup } from "@/components/brand/Brand";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ROUTES } from "@/lib/routes";

const SECTIONS = [
  { href: "#demo", label: "Live demo" },
  { href: "#product", label: "Product" },
  { href: "#how", label: "How it works" },
  { href: "#faq", label: "FAQ" },
];

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link
          href={ROUTES.home}
          aria-label="Relay home"
          className="rounded-field outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <BrandLockup subtitle="Ticket support" />
        </Link>

        <nav aria-label="Sections" className="ml-6 hidden flex-1 items-center gap-1 md:flex">
          {SECTIONS.map((section) => (
            <a
              key={section.href}
              href={section.href}
              className="rounded-field px-3 py-2 text-[14px] text-body outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
            >
              {section.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle className="hidden sm:grid" />
          <Link
            href={ROUTES.login}
            prefetch={false}
            className="inline-flex h-10 items-center rounded-field px-2.5 text-[14px] font-medium text-ink outline-none transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-brand sm:px-3"
          >
            Sign in
          </Link>
          <Link
            href={ROUTES.signup}
            className="inline-flex h-10 items-center rounded-field bg-ink px-4 text-[14px] font-medium text-surface outline-none transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span className="sm:hidden">Get started</span>
            <span className="hidden sm:inline">Create workspace</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
