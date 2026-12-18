import { ICON_PATHS, type IconName } from "./icon-paths";

/** Ikon Material Symbols inline. Selalu dekoratif (aria-hidden); nama aksesibel ada di kontrol induknya. */
export function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export type { IconName };
