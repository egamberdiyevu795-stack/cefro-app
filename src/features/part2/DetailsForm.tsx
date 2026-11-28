"use client";

import { PillAction } from "@/components/ds";
import { DETAILS } from "@/domain/part2/answer";

/** The student's own details: dashed boxes that become plain text once filled. "Use examples" fills the blanks. */
export function DetailsForm({ keys, details, onChange }: { keys: readonly string[]; details: Record<string, string>; onChange: (key: string, value: string) => void }) {
  const missing = keys.filter((k) => !details[k]?.trim());
  return (
    <div className="space-y-3" data-testid="details-form">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {keys.map((key) => {
          const spec = DETAILS[key];
          const filled = Boolean(details[key]?.trim());
          return (
            <label key={key} className="block text-label text-fg-muted">
              {spec.label}
              <input
                value={details[key] ?? ""}
                onChange={(e) => onChange(key, e.target.value)}
                placeholder={`e.g. ${spec.example}`}
                maxLength={40}
                className={`mt-1 block h-11 w-full rounded-tile bg-card px-3 text-body text-fg focus-visible:outline-2 focus-visible:outline-accent ${filled ? "border border-line" : "border border-dashed border-fg-subtle"}`}
              />
            </label>
          );
        })}
      </div>
      {missing.length > 0 && (
        <PillAction variant="quiet" onClick={() => missing.forEach((k) => onChange(k, DETAILS[k].example))}>
          Use examples for the empty boxes
        </PillAction>
      )}
    </div>
  );
}
