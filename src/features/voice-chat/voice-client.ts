import type { VoiceEvent, VoiceTurn } from "@/domain/voice-chat";

/** The server said no, in words for the student (a limit, the pause switch). `text` null: something else went wrong. */
export class VoiceRefused extends Error {
  constructor(readonly text: string | null) {
    super("voice-chat refused");
  }
}

async function refusal(response: Response): Promise<VoiceRefused> {
  const body = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  const { code = "", message = "" } = body?.error ?? {};
  return new VoiceRefused(message && /^(voice_\w+|ai_paused|daily_budget_reached)$/.test(code) ? message : null);
}

/** Wakes the server before it is needed, and learns early when the student may not talk now. */
export async function prepare(mock: string | null): Promise<VoiceRefused | null> {
  try {
    const response = await fetch(`/api/voice-chat${mock ? `?mock=${encodeURIComponent(mock)}` : ""}`, { credentials: "same-origin", cache: "no-store" });
    return response.ok ? null : await refusal(response);
  } catch {
    return null; // the turn itself will say so
  }
}

/** Sends one turn and hands over Cefro's answer line by line, as it arrives. Throws when the server refuses or the line drops. */
export async function talk(turn: { audio: Blob | null; question: string | null; turns: VoiceTurn[]; mock: string | null; signal: AbortSignal }, on: (event: VoiceEvent) => void): Promise<void> {
  const form = new FormData();
  if (turn.mock) form.set("mock", turn.mock);
  if (!turn.audio) form.set("opening", "1");
  else form.set("audio", new Blob([turn.audio], { type: turn.audio.type.split(";")[0] || "audio/webm" }), "javob");
  if (turn.question) form.set("question", turn.question);
  form.set("turns", JSON.stringify(turn.turns));
  const response = await fetch("/api/voice-chat", { method: "POST", body: form, credentials: "same-origin", signal: turn.signal });
  if (!response.ok || !response.body) throw await refusal(response);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  let last: VoiceEvent["type"] | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    const lines = (rest + (value ?? "")).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line) as VoiceEvent;
      last = event.type;
      on(event);
    }
    if (done) break;
  }
  if (last !== "end" && last !== "silent" && last !== "failed") throw new Error("voice-chat cut off");
}

/** Base64 16-bit sound to numbers the speaker takes. A sample cut in two by a piece's edge waits in `carry`. */
export function samplesFrom(data: string, carry: number[]): Float32Array<ArrayBuffer> {
  const bytes = [...carry, ...Uint8Array.from(atob(data), (c) => c.charCodeAt(0))];
  carry.length = 0;
  if (bytes.length % 2) carry.push(bytes.pop()!);
  const samples = new Float32Array(bytes.length / 2);
  for (let i = 0; i < samples.length; i++) {
    const value = bytes[i * 2] | (bytes[i * 2 + 1] << 8);
    samples[i] = (value > 32767 ? value - 65536 : value) / 32768;
  }
  return samples;
}
