"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { Logo } from "@/components/Logo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useSederhana } from "@/lib/use-sederhana";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/warga", label: "Cek status", icon: "search" },
  { href: "/warga/asisten", label: "Tanya asisten", icon: "chat" },
  { href: "/warga/sanggah", label: "Ajukan sanggah", icon: "report" },
  { href: "/warga/privasi", label: "Privasi", icon: "shield" },
];

const TITLES: [RegExp, string][] = [[/^\/warga\/sanggah/, "Ajukan sanggah"], [/^\/warga\/asisten/, "Tanya asisten"], [/^\/warga\/privasi/, "Kebijakan privasi"], [/^\/warga$/, "Cek status bansos"]];

export default function WargaLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  usePageTitle(pathname, TITLES);
  const [sederhana, setSederhana] = useSederhana();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="on-navy bg-navy text-on-navy">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/warga" className="rounded-md" aria-label="SAMPAI, cek status bansos">
            <Logo sub="Layanan warga · simulasi kanal Lontara+" />
          </Link>
          <button
            type="button"
            aria-pressed={sederhana}
            onClick={() => setSederhana(!sederhana)}
            className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-md border px-3 text-label-lg ${sederhana ? "border-on-navy bg-on-navy text-navy" : "border-[#3a4a80] bg-navy-muted text-on-navy hover:bg-[#263870]"}`}
          >
            <Icon name="format_size" size={20} />
            <span className="hidden sm:inline">Tampilan sederhana</span>
            <span className="sm:hidden">Huruf besar</span>
          </button>
        </div>
        <nav aria-label="Menu warga" className="border-t border-[#26387a]">
          <ul className="mx-auto flex max-w-2xl overflow-x-auto px-2">
            {NAV.map((n) => {
              const active = n.href === "/warga" ? pathname === "/warga" : pathname.startsWith(n.href);
              return (
                <li key={n.href} className="shrink-0">
                  <Link
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-12 items-center gap-1.5 px-3 text-label-lg ${active ? "font-bold text-on-navy" : "text-on-navy-muted hover:text-on-navy"}`}
                  >
                    <Icon name={n.icon} size={18} />
                    {n.label}
                    {active && <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-1 rounded-t-sm bg-on-navy" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
      <main id="konten" className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-2xl px-4 py-4 text-body-md text-muted">
          Prototipe Makassar Hackathon 2026 dengan data simulasi, bukan layanan resmi.{" "}
          <Link href="/warga/privasi" className="text-primary underline underline-offset-4">
            Kebijakan privasi
          </Link>
        </div>
      </footer>
    </div>
  );
}
