"use client";

import { Icon } from "./ui/Icon";
import { formatKoordinat } from "@/lib/domain/format";
import type { useLocation } from "@/lib/use-location";

export function LocationRow({ loc }: { loc: ReturnType<typeof useLocation> }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <Icon name="location_on" size={22} className="mt-0.5 text-primary" />
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-label-lg">Lokasi GPS</p>
          {loc.state === "siap" && loc.point ? (
            <>
              <p className="font-mono text-mono-md">{formatKoordinat(loc.point.lat, loc.point.lng)}</p>
              <p className="text-body-md text-muted">
                {loc.source === "simulasi"
                  ? "Lokasi simulasi di dekat titik tujuan (lingkungan demo)"
                  : `GPS perangkat${loc.point.accuracy_m ? ` · akurasi ${loc.point.accuracy_m} m` : ""}`}
              </p>
            </>
          ) : loc.state === "mencari" ? (
            <p className="text-body-md text-muted">Mencari sinyal GPS…</p>
          ) : (
            <p className="text-body-md text-danger-strong">{loc.error}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pl-9">
        <button
          type="button"
          onClick={() => loc.setSource(loc.source === "simulasi" ? "perangkat" : "simulasi")}
          className="min-h-12 rounded-md border border-border-strong px-3 text-label-lg hover:bg-primary-soft"
        >
          {loc.source === "simulasi" ? "Pakai GPS perangkat" : "Pakai lokasi simulasi"}
        </button>
        {loc.state === "gagal" && (
          <button type="button" onClick={loc.retry} className="min-h-12 rounded-md px-3 text-label-lg text-primary-strong hover:bg-primary-soft">
            Coba lagi
          </button>
        )}
      </div>
    </div>
  );
}
