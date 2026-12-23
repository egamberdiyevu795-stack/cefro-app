/**
 * "Show the Cefro button on every page": kept in this browser only, set by the owner on Admin → Voice. For everyone else
 * the switch is never set, so their pages read one empty value and load nothing. The button itself still asks the server
 * whether the account is the owner's (VoiceDock).
 */
const KEY = "cefro.voice-button";
const CHANGED = "cefro:voice-button";

export function voiceButtonOn(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setVoiceButton(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    // Private mode: the button stays hidden.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onVoiceButton(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
