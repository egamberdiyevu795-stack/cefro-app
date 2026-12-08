import { parseShareLinkInput } from "@/domain/growth/share-links";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { requireAdmin } from "@/server/access/admin";
import { createShareLink, listShareLinks } from "@/server/growth/share-links";

/** Share links (owner only; 404 for anyone else): `GET` the list with sign-ups and first answers, `POST { name, utm… }` makes one. */
export const GET = withErrorHandling(async () => {
  await requireAdmin("owner");
  return Response.json({ links: await listShareLinks() }, { headers: { "Cache-Control": "no-store" } });
});

export const POST = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const parsed = parseShareLinkInput(await request.json().catch(() => null));
  if ("problem" in parsed) throw new HttpError(400, "invalid_link", parsed.problem);
  return Response.json({ link: await createShareLink(admin.userId, parsed.input) }, { status: 201, headers: { "Cache-Control": "no-store" } });
});
