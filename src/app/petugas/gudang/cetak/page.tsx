"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { useAppData } from "@/lib/app-context";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { formatAngka } from "@/lib/domain/format";

export default function CetakPage() {
  return (
    <Suspense fallback={<LoadingState what="batch QR" />}>
      <Cetak />
    </Suspense>
  );
}

const MAX = 48;

function Cetak() {
  const kel = useSearchParams().get("kel") ?? "";
  const { snapshot, load, user } = useAppData();
  const list = useMemo(() => snapshot.packages.filter((p) => p.kelurahan === kel && p.status === "TERVALIDASI").slice(0, MAX), [snapshot.packages, kel]);
  const total = snapshot.packages.filter((p) => p.kelurahan === kel && p.status === "TERVALIDASI").length;
  const [qr, setQr] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    Promise.all(list.map(async (p) => [p.id, await QRCode.toDataURL(p.id, { margin: 1, width: 240, errorCorrectionLevel: "M" })] as const)).then((pairs) => {
      if (alive) setQr(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [list]);

  if (user?.role !== "petugas_gudang") return <EmptyState title="Khusus Petugas Gudang">Halaman cetak QR hanya untuk Petugas Gudang.</EmptyState>;
  if (load !== "ready") return <LoadingState what="paket" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="no-print flex items-center gap-2">
        <Link href="/petugas" className="inline-flex h-12 w-12 items-center justify-center rounded-md hover:bg-primary-soft" aria-label="Kembali ke beranda gudang">
          <Icon name="arrow_back" size={24} />
        </Link>
        <h1 className="text-headline-lg">QR batch Kel. {kel}</h1>
      </div>
      {list.length === 0 ? (
        <EmptyState title="Tidak ada paket menunggu">Semua paket untuk Kel. {kel} sudah keluar gudang.</EmptyState>
      ) : (
        <>
          <p className="no-print text-body-md text-muted">
            {formatAngka(list.length)} label{total > MAX ? ` (dari ${formatAngka(total)}, dicetak per ${MAX})` : ""}. Label hanya memuat kode acak, kelurahan, dan RT.
          </p>
          <Button className="no-print" icon="print" size="lg" onClick={() => window.print()}>
            Cetak label
          </Button>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-4 print:gap-2">
            {list.map((p) => (
              <li key={p.id} className="flex flex-col items-center gap-1 rounded-md border border-border bg-surface p-2 text-center break-inside-avoid">
                {qr[p.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr[p.id]} alt={`QR ${p.id}`} width={120} height={120} className="h-[120px] w-[120px]" />
                ) : (
                  <span className="h-[120px] w-[120px]" aria-hidden="true" />
                )}
                <span className="font-mono text-mono-md">{p.id}</span>
                <span className="text-label-sm text-muted">
                  Kel. {p.kelurahan} · {p.rt_rw.split("/")[0].trim()}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
