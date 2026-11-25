// Sessions are bearer tokens held by the browser; signing out simply discards the token client-side.
export async function POST() {
  return Response.json({ ok: true });
}
