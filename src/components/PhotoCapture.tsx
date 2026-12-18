"use client";

import { useId, useRef, useState } from "react";
import { fileToCompressedDataUrl, photoStats } from "@/lib/media";
import type { PhotoStats } from "@/lib/offline/queue";
import { Icon } from "./ui/Icon";

export interface CapturedPhoto {
  dataUrl: string;
  stats: PhotoStats;
}

/** Ambil foto dari kamera HP (atau pilih file di desktop). Dikompres di perangkat. */
export function PhotoCapture({ label, hint, value, onChange }: { label: string; hint: string; value: CapturedPhoto | null; onChange: (p: CapturedPhoto | null) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <Icon name="photo_camera" size={22} className="mt-0.5 text-primary" />
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="text-label-lg">
            {label}
          </label>
          <p className="text-body-md text-muted">{hint}</p>
        </div>
      </div>
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          setError(null);
          try {
            const dataUrl = await fileToCompressedDataUrl(f);
            onChange({ dataUrl, stats: await photoStats(dataUrl) });
          } catch {
            setError("Foto tidak bisa dibaca. Coba ambil ulang.");
          }
          setBusy(false);
        }}
      />
      {value ? (
        <div className="flex items-center gap-3 pl-9">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value.dataUrl} alt="Pratinjau foto yang diambil" width={96} height={72} className="h-[72px] w-24 rounded-md border border-border object-cover" />
          <button type="button" onClick={() => input.current?.click()} className="min-h-12 rounded-md border border-border-strong px-3 text-label-lg hover:bg-primary-soft">
            Ambil ulang
          </button>
          <button type="button" onClick={() => onChange(null)} className="min-h-12 rounded-md px-3 text-label-lg text-danger-strong hover:bg-danger-soft">
            Hapus
          </button>
        </div>
      ) : (
        <div className="pl-9">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex min-h-12 items-center gap-2 rounded-md bg-navy px-4 text-label-lg text-on-navy hover:bg-navy-muted">
            <Icon name="photo_camera" size={20} />
            {busy ? "Memproses foto…" : "Ambil foto"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="pl-9 text-body-md text-danger-strong">{error}</p>}
    </div>
  );
}
