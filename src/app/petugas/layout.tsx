"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { useApp } from "@/lib/app-context";
import { ROLE_LABEL } from "@/lib/domain/status";
import { Logo } from "@/components/Logo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/petugas", label: "Tugas", icon: "list_alt" },
  { href: "/petugas/scan", label: "Scan QR", icon: "qr_code_scanner" },
  { href: "/petugas/riwayat", label: "Riwayat", icon: "history" },
];

const TITLES: [RegExp, string][] = [[/^\/petugas\/login/, "Masuk petugas"], [/^\/petugas\/scan/, "Scan QR paket"], [/^\/petugas\/antar\/.+\/jadwal-ulang/, "Jadwalkan ulang"], [/^\/petugas\/antar\//, "Bukti terima"], [/^\/petugas\/riwayat/, "Riwayat & sinkronisasi"], [/^\/petugas\/gudang\/cetak/, "Cetak QR batch"], [/^\/petugas$/, "Tugas petugas"]];

export default function PetugasLayout({ children }: { children: ReactNode }) {
  const { user, sessionReady, mode, logout, online, queue } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  usePageTitle(pathname, TITLES);
  const isLogin = pathname === "/petugas/login";
  const staff = user && user.role !== "admin_dinsos";
  const pending = queue.filter((q) => q.actor_uid === user?.uid).length;

  useEffect(() => {
    if (sessionReady && !staff && !isLogin) router.replace("/petugas/login");
  }, [sessionReady, staff, isLogin, router]);

  if (isLogin) return <>{children}</>;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="on-navy sticky top-0 z-30 bg-navy text-on-navy">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-2">
          <Link href="/petugas" className="rounded-md" aria-label="SAMPAI Petugas, ke beranda tugas">
            <Logo size={32} withText={false} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-title-md font-display">{user ? ROLE_LABEL[user.role] : "Petugas"}</p>
            <p className="truncate text-label-sm text-on-navy-muted">{user?.kelurahan ? `Kel. ${user.kelurahan}` : user?.name ?? "Memuat sesi…"}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-sm ${online ? "bg-success-soft text-on-success-soft" : "bg-warning text-on-warning"}`}
            role="status"
          >
            <Icon name={online ? "cloud_done" : "cloud_off"} size={14} />
            {online ? "Online" : `Offline${pending ? ` · ${pending} antre` : ""}`}
          </span>
          <IconButton
            icon="logout"
            label="Keluar dari akun petugas"
            variant="onNavy"
            onClick={async () => {
              await logout();
              router.replace("/petugas/login");
            }}
          />
        </div>
        {mode === "demo" && (
          <p className="bg-navy-muted px-4 py-1 text-center text-label-sm text-on-navy-muted">Mode Demo · data simulasi tersimpan di perangkat ini</p>
        )}
      </header>

      <main id="konten" className="mx-auto w-full max-w-xl flex-1 px-4 pb-28 pt-4">
        {!sessionReady || !staff ? <LoadingState what="sesi petugas" /> : children}
      </main>

      {staff && (
        <nav aria-label="Navigasi petugas" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto grid max-w-xl grid-cols-3">
            {NAV.map((n) => {
              const active = n.href === "/petugas" ? pathname === "/petugas" : pathname.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-label-sm ${active ? "text-primary" : "text-muted hover:text-on-surface"}`}
                  >
                    {active && <span aria-hidden="true" className="absolute inset-x-6 top-0 h-1 rounded-b-sm bg-primary" />}
                    <Icon name={n.icon} size={24} />
                    <span className={active ? "font-bold" : ""}>{n.label}</span>
                    {n.href === "/petugas/riwayat" && pending > 0 && (
                      <span className="absolute right-[28%] top-2 min-w-5 rounded-full bg-warning px-1 text-center text-label-sm text-on-warning">
                        {pending}
                        <span className="sr-only"> menunggu sinkron</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
