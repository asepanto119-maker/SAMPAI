import { Icon, type IconName } from "./Icon";
import { STATUS_LABEL } from "@/lib/domain/status";
import type { PackageStatus, PriorityReason } from "@/lib/domain/types";

type Tone = "info" | "success" | "warning" | "danger" | "neutral" | "navy";

const tones: Record<Tone, string> = {
  info: "bg-primary-soft text-on-primary-soft",
  success: "bg-success-soft text-on-success-soft",
  warning: "bg-warning-soft text-on-warning-soft",
  danger: "bg-danger-soft text-on-danger-soft",
  neutral: "bg-background text-muted border border-border",
  navy: "bg-navy text-on-navy",
};

/** Lencana status nyata. Selalu teks + ikon, tidak hanya warna. */
export function Badge({ tone = "info", icon, children, className = "" }: { tone?: Tone; icon?: IconName; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-sm whitespace-nowrap ${tones[tone]} ${className}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<PackageStatus, { tone: Tone; icon: IconName }> = {
  TERVALIDASI: { tone: "neutral", icon: "inventory_2" },
  KELUAR_GUDANG: { tone: "info", icon: "local_shipping" },
  DI_KELURAHAN: { tone: "info", icon: "apartment" },
  DALAM_PENGANTARAN: { tone: "info", icon: "route" },
  DIJADWALKAN_ULANG: { tone: "warning", icon: "event_repeat" },
  DITERIMA_WARGA: { tone: "success", icon: "check_circle" },
};

export function StatusBadge({ status }: { status: PackageStatus }) {
  const t = STATUS_TONE[status];
  return (
    <Badge tone={t.tone} icon={t.icon}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function PriorityBadge({ reason }: { reason: PriorityReason }) {
  return (
    <Badge tone="warning" icon={reason === "LANSIA" ? "elderly" : "accessible"} className="!bg-warning !text-on-warning">
      {reason === "LANSIA" ? "Prioritas lansia" : "Prioritas disabilitas"}
    </Badge>
  );
}

export function DelayBadge({ label = "Terlambat" }: { label?: string }) {
  return (
    <Badge tone="warning" icon="schedule">
      {label}
    </Badge>
  );
}

/** Penanda halus bahwa angka & data berasal dari simulasi (PRD §9.4) */
export function SimBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm border border-dashed border-border-strong px-2 py-0.5 text-label-sm text-muted ${className}`}>
      <Icon name="database" size={14} />
      Data simulasi
    </span>
  );
}

export function PackageCode({ code, size = "md" }: { code: string; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "text-mono-lg" : size === "sm" ? "text-mono-sm" : "text-mono-md";
  return <span className={`font-mono ${cls} tracking-normal text-on-surface`}>{code}</span>;
}
