import type { Metadata } from "next";
import { VoiceStage } from "@/features/admin/VoiceStage";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";

export const metadata: Metadata = { title: "Admin · Voice", ...ADMIN_METADATA };

/**
 * Admin → Voice (owner, 23 Dec): one clean screen to film for social media. A student speaks, then the voice answers, and
 * the flowing wave moves with both. Owner only; no admin frame, so nothing of the admin shows in the video.
 */
export default async function AdminVoicePage() {
  await adminOrNotFound(true);
  return <VoiceStage />;
}
