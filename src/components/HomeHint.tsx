import type { RecipientLocation } from "@/lib/domain/types";
import { Icon } from "@/components/ui/Icon";

/** Patokan & alamat rumah untuk agen pemegang paket. Koordinat tidak ditampilkan sebagai teks. */
export function HomeHint({ home, compact = false }: { home: RecipientLocation; compact?: boolean }) {
  return (
    <div className={`mt-2 flex items-start gap-2 rounded-md bg-background p-3 text-body-md ${compact ? "" : "border border-border"}`}>
      <Icon name="home" size={18} className="mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0">
        {home.patokan && <p className="font-semibold text-on-surface">{home.patokan}</p>}
        <p className="text-muted">{home.alamat_teks}</p>
        {home.lokasi_diverifikasi && (
          <p className="mt-0.5 flex items-center gap-1 text-label-sm text-on-success-soft">
            <Icon name="verified" size={14} /> Lokasi pernah terverifikasi saat serah terima
          </p>
        )}
      </div>
    </div>
  );
}
