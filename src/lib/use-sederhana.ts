"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "sampai:sederhana";

/** Mode Tampilan Sederhana untuk lansia: huruf lebih besar dan langkah lebih sedikit. Disimpan di perangkat. */
export function useSederhana(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(document.documentElement.dataset.sederhana === "1");
    const obs = new MutationObserver(() => setOn(document.documentElement.dataset.sederhana === "1"));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-sederhana"] });
    return () => obs.disconnect();
  }, []);
  const set = useCallback((v: boolean) => {
    if (v) document.documentElement.dataset.sederhana = "1";
    else delete document.documentElement.dataset.sederhana;
    try {
      if (v) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {
      /* tetap berlaku untuk sesi ini */
    }
    setOn(v);
  }, []);
  return [on, set];
}
