"use client";

import { useEffect, useState } from "react";
import { Icon } from "./ui/Icon";

/** Text-to-speech (Web Speech API, bahasa Indonesia) untuk warga yang lebih nyaman mendengar */
export function SpeakButton({ text, label = "Bacakan", className = "" }: { text: string; label?: string; className?: string }) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  if (!supported) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "id-ID";
    u.rate = 0.92;
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("id"));
    if (voice) u.voice = voice;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className={`inline-flex min-h-12 items-center gap-2 rounded-md border border-border-strong bg-surface px-4 text-label-lg text-on-surface hover:bg-primary-soft ${className}`}
    >
      <Icon name={speaking ? "stop_circle" : "volume_up"} size={20} />
      {speaking ? "Hentikan suara" : label}
    </button>
  );
}
