"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Search, Settings2 } from "lucide-react";

import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/kit";
import { clearSession } from "@/lib/api";
import { useCurrentUser } from "@/lib/current-user";
import { ROUTES } from "@/lib/routes";
import { isStaff, pageTitleFor } from "./nav-items";

const ROLE_LABEL = { ADMIN: "Admin", AGENT: "Agent", USER: "Customer" } as const;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/** Staff search: jumps to the ticket queue with ?q=. "/" focuses it. */
function QueueSearch() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || isTypingTarget(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      className="relative hidden w-64 lg:block xl:w-80"
      onSubmit={(event) => {
        event.preventDefault();
        const q = query.trim();
        router.push(q ? `${ROUTES.tickets}?q=${encodeURIComponent(q)}` : ROUTES.tickets);
      }}
    >
      <label htmlFor="queue-search" className="sr-only">
        Search tickets
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id="queue-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search tickets or #id"
        className="h-9 w-full rounded-field border border-line bg-surface pl-9 pr-9 text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint hover:border-line-strong focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line bg-sunken px-1.5 font-mono text-[10px] text-faint">
        /
      </kbd>
    </form>
  );
}

export function Topbar() {
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const pageTitle = pageTitleFor(pathname, user?.role);

  const handleLogout = () => {
    clearSession();
    window.location.assign(ROUTES.login);
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-canvas/85 px-4 backdrop-blur-md md:gap-3 md:px-6">
      <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink md:invisible" title={pageTitle}>
        {pageTitle}
      </p>

      {isStaff(user?.role) ? <QueueSearch /> : null}

      <ThemeToggle />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            className="flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-field px-1.5 outline-none transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:pr-2"
          >
            <Avatar name={user?.username ?? "Account"} size="sm" />
            <span className="hidden text-left sm:block">
              <span className="block max-w-[120px] truncate text-[12px] font-semibold leading-tight text-ink">
                {user?.username ?? "Account"}
              </span>
              <span className="block text-[11px] leading-tight text-faint">
                {user ? ROLE_LABEL[user.role] : "…"}
              </span>
            </span>
            <ChevronDown className="hidden size-3.5 text-faint sm:block" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="w-60 rounded-inner border-line bg-surface p-1.5 shadow-float"
        >
          <DropdownMenuLabel className="px-2.5 py-2">
            <span className="block text-[13px] font-semibold text-ink">
              {user?.username ?? "Signed in"}
            </span>
            <span className="mt-0.5 block truncate text-[12px] font-normal text-faint">
              {user?.email ?? "Loading profile…"}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-line" />
          <DropdownMenuItem
            asChild
            className="cursor-pointer rounded-seg px-2.5 py-2 text-[13px] text-body focus:bg-sunken focus:text-ink"
          >
            <Link href={ROUTES.settings}>
              <Settings2 className="size-4" aria-hidden="true" />
              {isStaff(user?.role) ? "Settings" : "Profile"}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-line" />
          <DropdownMenuItem
            onSelect={handleLogout}
            className="cursor-pointer rounded-seg px-2.5 py-2 text-[13px] text-danger-ink focus:bg-danger-soft focus:text-danger-ink"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
