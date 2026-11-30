/**
 * The master answer's small markup (docs: "Part 2 lessons", master answer v6).
 *
 *   {slot}            a topic slot: changes with the card (resolved from the card and its happy / bad set)
 *   [detail]          the student's own detail: filled in by the student (dashed box until filled)
 *   ==phrase|reason== a score line: highlighted green, tapping it shows the one-line reason
 */
export type Segment =
  | { kind: "text"; text: string }
  | { kind: "slot"; text: string }
  | { kind: "detail"; key: string; text: string; filled: boolean }
  | { kind: "score"; text: string; reason: string };

export type Details = Readonly<Record<string, string>>;

/** Replace `{slot}` tokens from `slots`. An unknown slot is a programming error: it throws. */
export function resolveSlots(template: string, slots: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = slots[key];
    if (value === undefined) throw new Error(`Unknown slot {${key}}`);
    return `{{${value}}}`;
  });
}

/** Segments of a template whose slots were resolved with `resolveSlots` (slot values are wrapped in `{{…}}`). */
export function parseSegments(resolved: string, details: Details, labels: Readonly<Record<string, string>> = {}): Segment[] {
  const out: Segment[] = [];
  const re = /==(.+?)\|(.+?)==|\{\{(.+?)\}\}|\[(\w+)\]/g;
  let last = 0;
  for (let m = re.exec(resolved); m; m = re.exec(resolved)) {
    if (m.index > last) out.push({ kind: "text", text: resolved.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ kind: "score", text: m[1], reason: m[2] });
    else if (m[3] !== undefined) out.push({ kind: "slot", text: m[3] });
    else {
      const value = details[m[4]]?.trim();
      out.push({ kind: "detail", key: m[4], text: value || `[${labels[m[4]] ?? m[4]}]`, filled: Boolean(value) });
    }
    last = m.index + m[0].length;
  }
  if (last < resolved.length) out.push({ kind: "text", text: resolved.slice(last) });
  return out;
}

export const segmentsText = (segments: readonly Segment[]): string => segments.map((s) => s.text).join("");

/** Detail keys a resolved template uses. */
export function detailKeys(resolved: string): string[] {
  return [...new Set([...resolved.matchAll(/\[(\w+)\]/g)].map((m) => m[1]))];
}
