"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { onVoiceButton, voiceButtonOn } from "./voice-switch";

const VoiceDock = dynamic(() => import("./VoiceDock"), { ssr: false });

/** On every page, but its code loads only in a browser where the owner turned the button on. */
export function VoiceDockLoader() {
  const on = useSyncExternalStore(onVoiceButton, voiceButtonOn, () => false);
  return on ? <VoiceDock /> : null;
}
