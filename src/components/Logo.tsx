import Image from "next/image";

/** Logo SAMPAI dari aset tim (design/stitch/logo_sampai) */
export function Logo({ size = 36, withText = true, sub }: { size?: number; withText?: boolean; sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/logo-mark.png" alt={withText ? "" : "SAMPAI"} width={size} height={size} className="rounded-md" priority />
      {withText && (
        <span className="flex flex-col leading-tight">
          <span className="font-display text-title-md font-bold tracking-tight">SAMPAI</span>
          {sub && <span className="text-label-sm font-medium opacity-85">{sub}</span>}
        </span>
      )}
    </span>
  );
}
