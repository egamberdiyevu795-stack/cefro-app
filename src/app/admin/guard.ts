import { notFound } from "next/navigation";
import { connection } from "next/server";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findAdmin, type Admin } from "@/server/access/admin";

/** The signed-in admin for an admin page, or the standard not-found page (so the address reveals nothing). `owner`: owner only. */
export async function adminOrNotFound(owner = false): Promise<Admin> {
  await connection();
  assertServerConfigured();
  const admin = await findAdmin();
  if (!admin || (owner && admin.role !== "owner")) notFound();
  return admin;
}

export const ADMIN_METADATA = {
  robots: { index: false, follow: false },
  // iOS turns emails and numbers into underlined links; on these pages they are data, not links.
  formatDetection: { email: false, telephone: false, address: false },
} as const;
