import { Icon, type IconName } from "./ui/Icon";
import { formatTanggal, formatWita } from "@/lib/domain/format";

export interface TrailStep {
  key: string;
  title: string;
  icon: IconName;
  time: number | null;
  detail?: string | null;
  meta?: string | null;
  tone?: "done" | "current" | "pending" | "warning";
}

/**
 * Motif identitas SAMPAI: jejak serah terima berantai.
 * Garis vertikal, satu titik per tahap, stempel waktu WITA.
 */
export function CustodyTrail({ steps, label = "Jejak serah terima" }: { steps: TrailStep[]; label?: string }) {
  return (
    <ol aria-label={label} className="relative">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const tone = s.tone ?? (s.time ? "done" : "pending");
        const dot =
          tone === "done"
            ? "bg-navy text-on-navy"
            : tone === "current"
              ? "bg-primary text-on-primary ring-4 ring-primary-soft"
              : tone === "warning"
                ? "bg-warning text-on-warning"
                : "bg-surface text-muted border border-border-strong/50";
        return (
          <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span aria-hidden="true" className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${tone === "pending" ? "bg-border" : "bg-navy/70"}`} />}
            <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full ${dot}`}>
              <Icon name={s.icon} size={16} />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className={`text-label-lg ${tone === "pending" ? "text-muted" : "text-on-surface"}`}>
                {s.title}
                {tone === "current" && <span className="sr-only"> (tahap saat ini)</span>}
              </p>
              {s.time ? (
                <p className="font-mono text-mono-sm text-muted">
                  {formatTanggal(s.time)} · {formatWita(s.time)}
                </p>
              ) : (
                <p className="text-body-md text-muted">Belum</p>
              )}
              {s.detail && <p className="mt-0.5 text-body-md text-on-surface">{s.detail}</p>}
              {s.meta && <p className="font-mono text-mono-sm text-muted">{s.meta}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
