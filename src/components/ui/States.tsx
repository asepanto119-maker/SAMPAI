import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** Keadaan memuat: menyebut apa yang sedang dimuat */
export function LoadingState({ what }: { what: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 text-body-md text-muted">
      <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary-soft border-t-primary motion-reduce:animate-none" aria-hidden="true" />
      Memuat {what}…
    </div>
  );
}

/** Keadaan kosong: menyebut sebab dan satu langkah berikutnya */
export function EmptyState({ icon = "info", title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border-strong/40 bg-surface p-5">
      <Icon name={icon} size={24} className="text-muted" />
      <p className="text-title-md text-on-surface">{title}</p>
      {children && <div className="text-body-md text-muted">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/** Keadaan galat: apa yang gagal dan apa yang bisa dilakukan */
export function ErrorState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-danger/40 bg-danger-soft p-5 text-on-danger-soft">
      <div className="flex items-center gap-2">
        <Icon name="error" size={22} />
        <p className="text-title-md">{title}</p>
      </div>
      {children && <div className="text-body-md">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
