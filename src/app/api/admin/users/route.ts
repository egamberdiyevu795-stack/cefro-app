import { withErrorHandling } from "@/server/http";
import { requireAdmin, searchStudents } from "@/server/access/admin";

/** Admin panel search: `GET ?q=` (part of an email or a name; empty: the newest accounts). Owner and access managers; 404 for anyone else. */
export const GET = withErrorHandling(async (request: Request) => {
  await requireAdmin();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json({ results: await searchStudents(q) }, { headers: { "Cache-Control": "no-store" } });
});
