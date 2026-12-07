import { buildExport } from "@/features/review/export";
import { requireAdmin } from "@/server/access/admin";
import { withErrorHandling } from "@/server/http";
import { loadReviewRecords } from "@/server/review/load";

/** `GET`: the anonymous JSON export for Claude ("Claude uchun eksport"). Owner only; 404 for anyone else. Never cached. */
export const GET = withErrorHandling(async () => {
  await requireAdmin("owner");
  const data = buildExport(await loadReviewRecords());
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cefro-review-${data.exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
