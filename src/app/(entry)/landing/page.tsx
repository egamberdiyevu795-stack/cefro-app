import { redirect } from "next/navigation";
import { isMockQuery } from "@/features/demo/demo-mode";
import { HomeView } from "@/features/entry/HomeView";
import { isAccountDeletedQuery } from "@/features/settings/deleted";
import { isSignedIn } from "@/server/identity/current-user";

/**
 * The home page's two variants that need the address: `/?mock=1` (the demo, for a Preview with no variables) and
 * `/?deleted=1` (after "Hisobimni o’chirish"). next.config.ts rewrites those two addresses here; the plain `/` is the
 * static page in src/app/(home)/page.tsx, served from the CDN next to the visitor with no server work (phones on mobile
 * data in Uzbekistan waited seconds for a server-rendered home page). A signed-in visitor goes straight to the dashboard
 * (for the plain `/`, next.config.ts redirects on the login cookie before the page is served).
 */
export default async function HomeVariantPage(props: PageProps<"/landing">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  if (!mock && (await isSignedIn())) redirect("/dashboard");
  // After "Hisobimni o’chirish" (never in mock mode, where nothing is deleted).
  const deleted = !mock && isAccountDeletedQuery(query);
  return <HomeView mock={mock} deleted={deleted} />;
}
