/**
 * Liveness for the load balancer: the Next.js server is up and answering.
 * It deliberately does not call the API, so a backend outage doesn't make
 * the ALB cycle healthy web tasks.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "UP" }, { headers: { "Cache-Control": "no-store" } });
}
