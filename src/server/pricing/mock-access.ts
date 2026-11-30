import "server-only";

/**
 * What the paywall needs to know about a student. THERE IS NO MOCK BALANCE YET (automatic mock crediting and Telegram login
 * are not in this slice; Umid will add mocks by hand until they are built), so nothing is stored and this answers "unknown":
 *
 *   mocksLeft: null  no balance exists, so nobody is sent to the paywall and mocks keep working as before.
 *                    Once a balance exists, return the real number: 0 sends the student to /pricing at "Start mock".
 *   hasPurchased:    false, so the first-purchase-only package stays visible. Once purchases are recorded, return true after the first one.
 *
 * This is the ONE place to change when the balance is built; the page and the mock-start gate already read it.
 */
export interface MockAccess {
  mocksLeft: number | null;
  hasPurchased: boolean;
}

export async function getMockAccess(userId: string | null): Promise<MockAccess> {
  void userId;
  return { mocksLeft: null, hasPurchased: false };
}
