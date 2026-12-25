import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  History,
  LockKeyhole,
  MessagesSquare,
  Rows3,
  Star,
} from "lucide-react";

import { DemoLauncher } from "@/components/marketing/DemoLauncher";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: { absolute: "Relay — support that keeps its promises" },
};

const FEATURES = [
  {
    icon: BellRing,
    title: "SLA timers that warn early",
    body: "Every priority has a first-response and a resolution target. A ticket turns amber when a quarter of its window is left and red when the target is missed.",
  },
  {
    icon: Rows3,
    title: "One queue, ordered by urgency",
    body: "Filter by status, priority, assignee or project. Search titles, descriptions or a #id. Unassigned work is never hidden.",
  },
  {
    icon: MessagesSquare,
    title: "Public replies, internal notes",
    body: "Customers read the conversation. Notes between agents stay inside the team and never reach the customer’s screen.",
  },
  {
    icon: History,
    title: "An audit trail on every ticket",
    body: "Status changes, assignments, reopens and ratings are recorded with who did it and when, so nobody has to ask what happened.",
  },
  {
    icon: Star,
    title: "Ratings after every fix",
    body: "When a ticket is resolved the customer rates the answer from 1 to 5 stars, or reopens it if the fix didn’t hold.",
  },
  {
    icon: LockKeyhole,
    title: "Your workspace, sealed",
    body: "Every query is scoped to your workspace. Another team’s ticket id answers 404, not even a hint that it exists.",
  },
];

const STEPS = [
  {
    title: "Create your workspace",
    body: "Your company name, a username and a password. You are its first admin, with SLA targets already set.",
  },
  {
    title: "Bring your team and your customers",
    body: "Add agents from the Agents page. Customers sign up through your portal link, /p/your-company.",
  },
  {
    title: "Work the queue",
    body: "Agents claim, reply and resolve. Customers follow along, answer questions and rate the result.",
  },
];

const STACK = [
  ["API", "Spring Boot 3.5 · Java 21"],
  ["Data", "PostgreSQL 16 · Flyway migrations"],
  ["Isolation", "Hibernate tenant filter on every query"],
  ["Web", "Next.js 15 · React 19 · Tailwind v4"],
  ["Quality", "Integration tests for every rule above"],
];

const FAQ = [
  {
    q: "Is the live demo the real product?",
    a: "Yes. It is the same application with a workspace of fictional people and tickets. Anyone can explore it, and every change is wiped each night at 03:00 UTC. Demo accounts can’t be edited and nothing can be permanently deleted.",
  },
  {
    q: "Who can see my workspace?",
    a: "Only its members. Each workspace is isolated in the database layer: other workspaces can’t list, read or guess your tickets, people or settings.",
  },
  {
    q: "Can customers see internal notes?",
    a: "No. Internal notes are only returned to agents and admins, and the activity trail hides them from customers too.",
  },
  {
    q: "Does it cost anything?",
    a: "No. There is no plan to upgrade to and no card to enter.",
  },
];

export default function LandingPage() {
  return (
    <>
      <MarketingHeader />
      <main id="main-content">
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />
          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-[1.02fr_1fr] lg:gap-12 lg:pb-28 lg:pt-24">
            <div className="animate-rise min-w-0">
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-faint">
                Ticket support for small teams
              </p>
              <h1 className="mt-5 font-serif text-[46px] font-normal leading-[0.98] tracking-[-0.015em] text-ink sm:text-[60px] lg:text-[72px]">
                Support that keeps its <em className="text-brand-ink">promises</em>.
              </h1>
              <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-body">
                Relay gives your team one calm queue, clear ownership and SLA timers that warn you
                before a customer has to chase you.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#demo"
                  className="inline-flex h-12 items-center gap-2 rounded-field bg-brand px-5 text-[15px] font-medium text-on-brand shadow-soft outline-none transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Explore the live demo
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
                <Link
                  href={ROUTES.signup}
                  className="inline-flex h-12 items-center rounded-field border border-line-strong bg-surface px-5 text-[15px] font-medium text-ink outline-none transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Create your workspace
                </Link>
              </div>
              <p className="mt-4 text-[13px] text-faint">
                No card, no install. The demo resets every night.
              </p>
            </div>
            <div className="animate-rise min-w-0" style={{ animationDelay: "120ms" }}>
              <ProductPreview />
            </div>
          </div>
        </section>

        <section id="demo" className="scroll-mt-16 border-y border-line bg-surface/60">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
            <div className="max-w-2xl">
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-faint">Live demo</p>
              <h2 className="mt-3 font-serif text-[36px] font-normal leading-[1.05] text-ink sm:text-[44px]">
                See it from every side of the desk.
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-body">
                One click signs you in to a shared workspace with 40 tickets, three agents and six
                customers. Same ticket, three points of view.
              </p>
            </div>
            <div className="mt-10">
              <DemoLauncher />
            </div>
            <p className="mt-2 text-[13px] text-faint">
              Fictional data. Changes are wiped every night at 03:00 UTC.
            </p>
          </div>
        </section>

        <section id="product" className="scroll-mt-16">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
            <div className="max-w-2xl">
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-faint">Product</p>
              <h2 className="mt-3 font-serif text-[36px] font-normal leading-[1.05] text-ink sm:text-[44px]">
                Everything a ticket needs. Nothing it doesn’t.
              </h2>
            </div>
            <ul className="mt-12 grid overflow-hidden rounded-card border border-line sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <li
                    key={feature.title}
                    className="-mb-px -mr-px border-b border-r border-line bg-surface p-6 sm:p-7"
                  >
                    <Icon className="size-5 text-brand-ink" strokeWidth={1.8} aria-hidden="true" />
                    <h3 className="mt-4 text-[16px] font-semibold text-ink">{feature.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-body">{feature.body}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="how" className="scroll-mt-16 border-y border-line bg-surface/60">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:py-24">
            <div>
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-faint">How it works</p>
              <h2 className="mt-3 font-serif text-[36px] font-normal leading-[1.05] text-ink sm:text-[44px]">
                Up and running before your coffee cools.
              </h2>
            </div>
            <ol className="space-y-8">
              {STEPS.map((step, index) => (
                <li key={step.title} className="grid grid-cols-[3rem_1fr] gap-4">
                  <span className="font-mono text-[13px] text-faint">0{index + 1}</span>
                  <div className="border-t border-line pt-4">
                    <h3 className="text-[17px] font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-body">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="stack-title">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <h2 id="stack-title" className="font-mono text-[12px] uppercase tracking-[0.14em] text-faint">
              Under the hood
            </h2>
            <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
              {STACK.map(([term, detail]) => (
                <div key={term} className="border-t border-line pt-4">
                  <dt className="text-[13px] font-medium text-ink">{term}</dt>
                  <dd className="mt-1 text-[13px] leading-snug text-body">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="faq" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
            <h2 className="font-serif text-[36px] font-normal leading-[1.05] text-ink sm:text-[44px]">
              Questions, answered.
            </h2>
            <div className="divide-y divide-line border-y border-line">
              {FAQ.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-field py-4 text-[16px] font-medium text-ink outline-none focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span
                      aria-hidden="true"
                      className="text-[20px] leading-none text-faint transition-transform duration-200 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-5 pr-8 text-[15px] leading-relaxed text-body">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-20 sm:px-6">
          <div className="brand-gradient relative isolate mx-auto w-full max-w-6xl overflow-hidden rounded-panel px-6 py-14 text-center text-white sm:px-12">
            <div aria-hidden="true" className="noise pointer-events-none absolute inset-0 opacity-[0.15] mix-blend-soft-light" />
            <h2 className="relative font-serif text-[34px] font-normal leading-[1.05] text-white sm:text-[46px]">
              A calmer queue by Monday.
            </h2>
            <p className="relative mx-auto mt-4 max-w-md text-[16px] text-white/80">
              Create a workspace in under a minute, or look around the demo first.
            </p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href={ROUTES.signup}
                className="inline-flex h-12 items-center rounded-field bg-white px-5 text-[15px] font-medium text-[#111318] outline-none transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Create your workspace
              </Link>
              <a
                href="#demo"
                className="inline-flex h-12 items-center rounded-field border border-white/40 px-5 text-[15px] font-medium text-white outline-none transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Open the live demo
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-faint sm:px-6">
          <p>© 2026 Relay</p>
          <nav aria-label="Footer" className="flex gap-5">
            <a href="#demo" className="hover:text-ink">Live demo</a>
            <Link href={ROUTES.login} prefetch={false} className="hover:text-ink">Sign in</Link>
            <Link href={ROUTES.signup} className="hover:text-ink">Create workspace</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
