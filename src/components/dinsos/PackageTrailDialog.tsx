"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { trailSteps } from "@/lib/trail";
import { isDelayed, stageAgeMs } from "@/lib/domain/rules";
import { formatDurasi, formatWaktuLengkap } from "@/lib/domain/format";
import { CustodyTrail } from "@/components/CustodyTrail";
import { Dialog } from "@/components/ui/Dialog";
import { Badge, DelayBadge, PackageCode, PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

/** Jejak lengkap satu paket untuk Admin Dinsos. Membuka jejak & foto tercatat di log akses. */
export function PackageTrailDialog({ packageId, onClose }: { packageId: string | null; onClose: () => void }) {
  const { pkgById, snapshot, now, logAccess, getPhoto } = useApp();
  const pkg = packageId ? pkgById.get(packageId) : undefined;
  const [photo, setPhoto] = useState<{ state: "tutup" } | { state: "memuat" } | { state: "ada"; src: string; sample: boolean } | { state: "kosong" }>({ state: "tutup" });

  useEffect(() => {
    setPhoto({ state: "tutup" });
    if (packageId) logAccess("LIHAT_JEJAK_PAKET", packageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  const showPhoto = async () => {
    if (!pkg) return;
    setPhoto({ state: "memuat" });
    // getPhoto selalu mencatat akses (di server pada mode MySQL), termasuk untuk foto contoh simulasi.
    const src = await getPhoto("proof", pkg.id).catch(() => null);
    const sample = pkg.delivery_proof?.photo_sample ?? null;
    setPhoto(src ? { state: "ada", src, sample: false } : sample ? { state: "ada", src: sample, sample: true } : { state: "kosong" });
  };

  return (
    <Dialog open={Boolean(packageId)} onClose={onClose} title="Jejak serah terima paket" wide>
      {!pkg ? (
        <EmptyState title="Paket tidak ditemukan">Kode {packageId} tidak ada di data.</EmptyState>
      ) : (
        <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <PackageCode code={pkg.id} size="lg" />
              <StatusBadge status={pkg.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              {pkg.priority_reason && <PriorityBadge reason={pkg.priority_reason} />}
              {isDelayed(pkg, now) && <DelayBadge label={`Terlambat · ${formatDurasi(stageAgeMs(pkg, now))} di tahap ini`} />}
              {pkg.has_anomaly && <Badge tone="danger" icon="warning">Ditandai kejanggalan</Badge>}
              {pkg.sanggah_aktif && <Badge tone="info" icon="report">Ada sanggah aktif</Badge>}
            </div>
            <dl className="grid grid-cols-2 gap-3 text-body-md">
              <div>
                <dt className="text-label-sm text-muted">Penerima</dt>
                <dd>{pkg.recipient_masked_name}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-muted">Wilayah</dt>
                <dd>
                  Kel. {pkg.kelurahan}, {pkg.rt_rw}
                </dd>
              </div>
              <div>
                <dt className="text-label-sm text-muted">Isi</dt>
                <dd>{pkg.item_type}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-muted">Pemegang terakhir</dt>
                <dd>{pkg.current_holder_name ?? "-"}</dd>
              </div>
            </dl>
            {pkg.delivery_proof && (
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <p className="text-label-lg">Bukti terima</p>
                <p className="text-body-md">
                  {formatWaktuLengkap(pkg.delivery_proof.timestamp)} · wajah {pkg.delivery_proof.face_verified ? `cocok ${Math.round(pkg.delivery_proof.face_score * 100)}%` : "tidak cocok"} (simulasi)
                </p>
                <p className="text-body-md">
                  Pemeriksaan foto:{" "}
                  {pkg.delivery_proof.ai_check_status === "MERAGUKAN" ? (
                    <strong className="text-danger-strong">meragukan, {pkg.delivery_proof.ai_note}</strong>
                  ) : pkg.delivery_proof.ai_check_status === "VALID" ? (
                    "jelas"
                  ) : pkg.delivery_proof.ai_check_status === "MENUNGGU" ? (
                    "menunggu"
                  ) : (
                    "tidak diperiksa"
                  )}
                </p>
                {photo.state === "tutup" && (
                  <Button variant="secondary" icon="visibility" onClick={showPhoto}>
                    Lihat foto bukti (tercatat di log akses)
                  </Button>
                )}
                {photo.state === "memuat" && <p className="text-body-md text-muted">Memuat foto…</p>}
                {photo.state === "kosong" && <p className="text-body-md text-muted">Foto tidak tersedia untuk paket ini pada data simulasi.</p>}
                {photo.state === "ada" && (
                  <figure>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.src} alt={`Foto bukti terima ${pkg.id}`} width={480} height={360} className="h-auto w-full rounded-md border border-border" />
                    {photo.sample && <figcaption className="mt-1 text-label-sm text-muted">Contoh foto simulasi.</figcaption>}
                  </figure>
                )}
              </div>
            )}
          </div>
          <CustodyTrail steps={trailSteps(pkg.kelurahan, snapshot.logs.filter((l) => l.package_id === pkg.id), { staff: true, flagLast: pkg.has_anomaly })} />
        </div>
      )}
    </Dialog>
  );
}
