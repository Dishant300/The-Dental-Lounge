import { NextResponse, type NextRequest } from "next/server";

/**
 * Embedded previews often run the app inside a sandboxed frame. The browser then
 * treats the page as a foreign ("null") origin and blocks every fetch() unless the
 * server answers with CORS headers. Sessions are bearer tokens (never cookies), so
 * allowing any origin does not expose a signed-in session to other sites.
 */
function corsHeaders(req: NextRequest): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers":
      req.headers.get("access-control-request-headers") || "Content-Type, Authorization, X-Session-Token",
    "Access-Control-Max-Age": "86400",
  };
}

export function proxy(req: NextRequest) {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new NextResponse(null, { status: 204, headers: cors });

  // Fallback transport: if an intermediary strips auth headers, the client retries
  // with the session token in the query string; expose it to route handlers.
  const requestHeaders = new Headers(req.headers);
  const st = req.nextUrl.searchParams.get("_st");
  if (st && !requestHeaders.get("x-session-token")) requestHeaders.set("x-session-token", st);

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png|images/).*)"],
};
