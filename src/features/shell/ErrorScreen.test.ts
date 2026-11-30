import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ErrorScreen } from "./ErrorScreen";

const render = (digest?: string) => renderToStaticMarkup(createElement(ErrorScreen, { digest, onRetry: () => {} }));

describe("page-failure screen", () => {
  it("says the service is unavailable, and promises nothing about saved answers (the database may be what failed)", () => {
    const html = render("2061102054");
    expect(html).toContain("CEFRO hozir ishlamayapti");
    expect(html).toContain("Bizda nimadir ishlamayapti, shuning uchun bu sahifa ochilmayapti. Bir necha daqiqadan keyin qayta urinib ko’ring.");
    expect(html).not.toMatch(/safe/i);
    expect(html).not.toMatch(/earlier answers|your answers/i);
    expect(html).toContain("Murojaat raqami: 2061102054");
  });

  it("one black button (Qayta urinish), a quiet link to the dashboard, no text under 11 px", () => {
    const html = render();
    expect(html.match(/class="[^"]*\bbg-primary text-on-primary\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Qayta urinish");
    expect(html).toContain('href="/dashboard"');
    expect(html).not.toContain("Murojaat raqami:");
    expect(html).not.toMatch(/text-\[(\d|10)(\.\d+)?px\]|text-xs\b/);
  });
});
