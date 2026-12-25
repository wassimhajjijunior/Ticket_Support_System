export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "relay-theme";

/**
 * Runs in <head> before first paint so a dark-mode user never sees a white
 * flash. Light is the default. If storage is blocked (private mode) the page
 * simply stays light, which is the intended fallback.
 */
export const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("${THEME_STORAGE_KEY}")==="dark"){document.documentElement.classList.add("dark")}}catch(_){}})();`;

export function readTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the choice still applies for this page view.
  }
}
