/**
 * The card students pay to (owner, 14 Dec), shown by the bot as soon as a student comes from the plan screen. It is the
 * receiving card, shown to every paying student anyway. No spaces: Telegram copies the <code> text as it is, and some bank apps
 * refuse spaces in a card number. PAYMENT_CARD_NUMBER / PAYMENT_CARD_HOLDER override it without a
 * code change (Vercel → Environment Variables), e.g. when the card changes.
 */
export const PAYMENT_CARD = {
  number: (process.env.PAYMENT_CARD_NUMBER ?? "9860120117581492").trim(),
  holder: (process.env.PAYMENT_CARD_HOLDER ?? "Egamberdiyev Umidjon").trim(),
};
