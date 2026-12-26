import type { FullConfig } from "@playwright/test";

const READY_TIMEOUT_MS = 180_000;

/**
 * Waits until the whole stack answers through the web app's /api proxy and the
 * demo workspace is seeded. A 404 from /auth/demo means the API runs without
 * the "demo" profile, which the suite needs.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL ?? "http://localhost:3000";
  const deadline = Date.now() + READY_TIMEOUT_MS;
  let last = "no response yet";

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseURL}/api/auth/demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "AGENT" }),
      });
      if (response.ok) return;
      last = `POST /api/auth/demo answered HTTP ${response.status}`;
    } catch (reason) {
      last = reason instanceof Error ? reason.message : String(reason);
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }

  throw new Error(
    `The stack at ${baseURL} was not ready after ${READY_TIMEOUT_MS / 1000}s (${last}). ` +
      "Start it with the demo profile: SPRING_PROFILES_ACTIVE=dev,demo docker compose -f docker/docker-compose.yml up -d --build --wait"
  );
}
