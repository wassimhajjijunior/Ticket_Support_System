"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { applyTheme, readTheme, type Theme } from "./theme";

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(readTheme());
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        setTheme(next);
      }}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={cn(
        "grid size-10 shrink-0 cursor-pointer place-items-center rounded-field text-faint outline-none transition-colors duration-150 hover:bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        className
      )}
    >
      {theme === "dark" ? (
        <Sun className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <Moon className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
      )}
    </button>
  );
}
