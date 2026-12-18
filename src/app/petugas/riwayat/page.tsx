"use client";

import { useEffect, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { isSimulatedOffline, setSimulatedOffline, type QueueItem } from "@/lib/offline/queue";
import { formatTanggal, formatWita } from "@/lib/domain/format";
import { STAGE_LABEL, STATUS_LABEL } from "@/lib/domain/status";
import { Button } from "@/components/ui/Button";
import { Badge, PackageCode } from "@/components/ui/Badge";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";

const KIND_LABEL: Record<QueueItem["kind"], string> = { handover: "Serah terima", deliver: "Bukti terima", reschedule: "Jadwal ulang" };

export default function RiwayatPage() {
  const { user, snapshot, anomalies, load, queue, online, syncNow, dropQueued } = useAppData();
  const [sim, setSim] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => setSim(isSimulatedOffline()), []);

  const mine = queue.filter((q) => q.actor_uid === user?.uid);
  const logs = snapshot.logs.filter((l) => l.actor_uid === user?.uid).slice().reverse().slice(0, 60);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-headline-lg">Riwayat & sinkronisasi</h1>

      <section aria-labelledby="antrean" className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="antrean" className="text-title-md">
            Menunggu sinkron ({mine.length})
          </h2>
          <Badge tone={online ? "success" : "warning"} icon={online ? "cloud_done" : "cloud_off"}>
            {online ? "Online" : "Offline"}
          </Badge>
        </div>
        {mine.length === 0 ? (
          <p className="text-body-md text-muted">Semua catatan sudah terkirim ke server. Saat sinyal terputus, catatan baru disimpan di sini dulu.</p>
        ) : (
          <ul className="divide-y divide-border">
            {mine.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <PackageCode code={q.package_id} />
                <span className="text-body-md">{KIND_LABEL[q.kind]}</span>
                <span className="font-mono text-mono-sm text-muted">{formatWita(q.created_at)}</span>
                {q.state === "GAGAL" ? (
                  <>
                    <Badge tone="danger" icon="error">Gagal</Badge>
                    <p className="w-full text-body-md text-danger-strong">{q.error}</p>
                    <Button variant="ghost" onClick={() => dropQueued(q.id)} icon="close">
                      Hapus dari antrean
                    </Button>
                  </>
                ) : (
                  <Badge tone="warning" icon="pending">Menunggu sinkron</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
        <Button
          icon="sync"
          disabled={!online || mine.length === 0 || syncing}
          onClick={async () => {
            setSyncing(true);
            const r = await syncNow();
            setSyncing(false);
            setSyncMsg(r.sent + r.failed === 0 ? "Tidak ada yang perlu dikirim." : `${r.sent} catatan terkirim${r.failed ? `, ${r.failed} gagal (lihat alasannya di atas)` : ""}.`);
          }}
        >
          {syncing ? "Menyinkronkan…" : "Sinkronkan sekarang"}
        </Button>
        {!online && <p className="text-body-md text-muted">Tombol aktif saat perangkat kembali online.</p>}
        <p role="status" className="text-body-md text-on-success-soft">
          {syncMsg}
        </p>

        <div className="mt-1 border-t border-border pt-3">
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              role="switch"
              aria-checked={sim}
              checked={sim}
              onChange={(e) => {
                setSim(e.target.checked);
                setSimulatedOffline(e.target.checked);
                setSyncMsg(null);
              }}
              className="h-6 w-6 accent-[#1e5bef]"
            />
            <span>
              <span className="block text-label-lg">Simulasikan sinyal terputus</span>
              <span className="block text-body-md text-muted">Untuk demo antrean offline tanpa mematikan jaringan.</span>
            </span>
          </label>
        </div>
      </section>

      <section aria-labelledby="riwayat">
        <h2 id="riwayat" className="text-title-md">Serah terima terakhir Anda</h2>
        {load !== "ready" ? (
          <LoadingState what="riwayat" />
        ) : logs.length === 0 ? (
          <div className="mt-2">
            <EmptyState icon="history" title="Belum ada serah terima">Catatan muncul di sini setelah Anda memindai paket.</EmptyState>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface">
            {logs.map((l) => {
              const anom = l.status_after === "DITERIMA_WARGA" ? anomalies.find((a) => a.status !== "RESOLVED" && a.affected_package_ids.includes(l.package_id)) : undefined;
              const followUp = anom?.history.slice().reverse().find((h) => h.action === "VERIFIKASI_ULANG" || h.action === "ESKALASI");
              return (
                <li key={l.id} className="flex flex-col gap-0.5 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <PackageCode code={l.package_id} />
                    <span className="text-body-md">{STATUS_LABEL[l.status_after]}</span>
                    {anom && (
                      <Badge tone="danger" icon="warning">
                        {anom.status === "ESCALATED" ? "Audit lapangan" : anom.status === "INVESTIGATING" ? "Verifikasi ulang" : "Foto meragukan"}
                      </Badge>
                    )}
                  </div>
                  <p className="flex items-center gap-1 text-body-md text-muted">
                    <Icon name="swap_horiz" size={16} /> {STAGE_LABEL[l.from_stage]} ke {STAGE_LABEL[l.to_stage]}
                    {l.note ? ` · ${l.note}` : ""}
                  </p>
                  {followUp?.note && <p className="text-body-md text-danger-strong">Catatan Dinsos: {followUp.note}</p>}
                  <p className="font-mono text-mono-sm text-muted">
                    {formatTanggal(l.timestamp)} · {formatWita(l.timestamp)}
                    {l.lat !== null ? ` · ${l.lat.toFixed(4)}, ${l.lng!.toFixed(4)}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
