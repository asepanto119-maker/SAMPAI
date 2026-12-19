"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/app-context";
import { DISPUTE_CATEGORY_LABEL } from "@/lib/domain/mutations";
import { formatWaktuLengkap, formatDurasi } from "@/lib/domain/format";
import { trailSteps } from "@/lib/trail";
import type { Dispute, DisputeStatus } from "@/lib/domain/types";
import { PageHeader } from "@/components/dinsos/PageHeader";
import { CustodyTrail } from "@/components/CustodyTrail";
import { Badge, PackageCode, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, TextArea } from "@/components/ui/Field";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";

const ST: Record<DisputeStatus, { label: string; tone: "info" | "warning" | "success" }> = {
  BARU: { label: "Baru", tone: "info" },
  DIPROSES: { label: "Diproses", tone: "warning" },
  SELESAI: { label: "Selesai", tone: "success" },
};

export default function SanggahPage() {
  return (
    <Suspense fallback={<LoadingState what="sanggah" />}>
      <Sanggah />
    </Suspense>
  );
}

function Sanggah() {
  const { snapshot, now } = useAppData();
  const params = useSearchParams();
  const [tab, setTab] = useState<"" | DisputeStatus>("");
  const list = snapshot.disputes.filter((d) => !tab || d.status === tab);
  const selectedId = params.get("id") ?? list[0]?.id ?? null;
  const selected = snapshot.disputes.find((d) => d.id === selectedId) ?? null;
  const count = (s: DisputeStatus) => snapshot.disputes.filter((d) => d.status === s).length;

  return (
    <div>
      <PageHeader title="Sanggah warga" desc="Laporan dari halaman warga (simulasi kanal Lontara+). Setiap sanggah terhubung ke jejak serah terima paketnya." />
      <div role="tablist" aria-label="Saring menurut status" className="mb-4 flex flex-wrap gap-2">
        {([["", `Semua (${snapshot.disputes.length})`], ["BARU", `Baru (${count("BARU")})`], ["DIPROSES", `Diproses (${count("DIPROSES")})`], ["SELESAI", `Selesai (${count("SELESAI")})`]] as const).map(([v, label]) => (
          <button key={v} role="tab" type="button" aria-selected={tab === v} onClick={() => setTab(v)} className={`min-h-12 rounded-full border px-4 text-label-lg ${tab === v ? "border-navy bg-navy text-on-navy" : "border-border-strong bg-surface hover:bg-primary-soft"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <section aria-label="Daftar sanggah">
          {list.length === 0 ? (
            <EmptyState icon="report" title="Belum ada sanggah di status ini">Sanggah baru muncul di sini begitu warga mengirim laporan dari halaman cek status.</EmptyState>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map((d) => (
                <li key={d.id}>
                  <Link href={`/dinsos/sanggah?id=${d.id}`} aria-current={d.id === selected?.id ? "true" : undefined} className={`flex flex-col gap-1 rounded-lg border p-3 ${d.id === selected?.id ? "border-navy bg-primary-soft" : "border-border bg-surface hover:border-primary"}`}>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-mono-md">{d.id}</span>
                      <Badge tone={ST[d.status].tone}>{ST[d.status].label}</Badge>
                    </span>
                    <span className="text-label-lg">{DISPUTE_CATEGORY_LABEL[d.category]}</span>
                    <span className="text-label-sm text-muted">
                      {d.package_id} · Kel. {d.kelurahan} · {formatDurasi(now - d.created_at)} lalu
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {selected ? <Detail key={selected.id} d={selected} /> : <EmptyState title="Pilih sanggah">Pilih laporan di daftar untuk melihat detail dan jejak paket.</EmptyState>}
      </div>
    </div>
  );
}

function Detail({ d }: { d: Dispute }) {
  const { pkgById, snapshot, anomalies, logAccess, getPhoto, updateDispute: updateDisputeStatus } = useAppData();
  const pkg = pkgById.get(d.package_id);
  const anomaly = anomalies.find((a) => a.affected_package_ids.includes(d.package_id) && a.status !== "RESOLVED");
  const [note, setNote] = useState(d.response_note ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null | "memuat">(null);

  useEffect(() => {
    logAccess("LIHAT_SANGGAH", d.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.id]);

  const set = async (status: DisputeStatus) => {
    if (!updateDisputeStatus) return;
    if (status === "SELESAI" && note.trim().length < 5) {
      setMsg("Tulis tanggapan untuk warga sebelum menandai selesai.");
      return;
    }
    setBusy(true);
    await updateDisputeStatus(d.id, { status, response_note: note.trim() || null });
    setBusy(false);
    setMsg(`Status sanggah ${d.id} menjadi ${ST[status].label}.`);
  };

  return (
    <section aria-labelledby="detail-sanggah" className="flex min-w-0 flex-col gap-5">
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="detail-sanggah" className="font-mono text-mono-lg">{d.id}</h2>
          <Badge tone={ST[d.status].tone}>{ST[d.status].label}</Badge>
          {anomaly && (
            <Link href={`/dinsos/anomali?id=${encodeURIComponent(anomaly.id)}`} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-danger-soft px-3 text-label-sm text-on-danger-soft hover:underline">
              <Icon name="warning" size={14} /> Terhubung kejanggalan: {anomaly.rule_summary.slice(0, 48)}…
            </Link>
          )}
        </div>
        <p className="mt-1 text-label-sm text-muted">Masuk {formatWaktuLengkap(d.created_at)} · via halaman warga</p>
        <p className="mt-3 text-label-lg">{DISPUTE_CATEGORY_LABEL[d.category]}</p>
        {d.category === "PINDAH_DOMISILI" && (
          <p className="mt-1 flex items-center gap-2 rounded-md bg-warning-soft/60 p-2 text-body-md text-foreground">
            <Icon name="location_on" size={16} />
            Perlu penyesuaian alamat pengantaran di menu Data Alamat Pengantaran sebelum paket diantar ulang.
          </p>
        )}
        <blockquote className="mt-1 border-l-4 border-border-strong pl-3 text-body-lg">{d.description}</blockquote>
        {(d.messages?.length ?? 0) > 0 && (
          <div className="mt-4">
            <h3 className="text-label-md text-muted">Riwayat tindak lanjut ({d.messages!.length})</h3>
            <ol className="mt-2 flex flex-col gap-2 border-l-2 border-border-strong pl-3">
              {d.messages!.map((m) => (
                <li
                  key={m.id}
                  className={`rounded-md p-2.5 ${m.sender === "WARGA" ? "bg-warning-soft/50 text-foreground" : "bg-primary-soft/60 text-on-primary-soft"}`}
                >
                  <p className="text-label-sm">
                    {m.sender === "WARGA" ? "Tindak lanjut warga" : "Tanggapan Dinsos"}
                    {m.status_after ? ` (${ST[m.status_after].label})` : ""} · {formatWaktuLengkap(m.created_at)}
                  </p>
                  <p className="mt-0.5 text-body-md">{m.note}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
        {d.has_photo && (
          <div className="mt-3">
            {photo === null ? (
              <Button variant="secondary" icon="visibility" onClick={async () => { setPhoto("memuat"); setPhoto((await getPhoto("dispute", d.id).catch(() => null)) ?? null); }}>
                Lihat foto dari warga (tercatat di log akses)
              </Button>
            ) : photo === "memuat" ? (
              <p className="text-body-md text-muted">Memuat foto…</p>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={`Foto lampiran sanggah ${d.id}`} width={480} height={360} className="h-auto max-w-sm rounded-md border border-border" />
            )}
          </div>
        )}
      </div>

      {pkg ? (
        <div className="grid gap-5 rounded-xl border border-border bg-surface p-5 lg:grid-cols-[1fr_1.2fr]">
          <div className="flex flex-col gap-2">
            <h3 className="text-title-md">Catatan sistem</h3>
            <div className="flex flex-wrap items-center gap-2">
              <PackageCode code={pkg.id} />
              <StatusBadge status={pkg.status} />
            </div>
            <p className="text-body-md">{pkg.recipient_masked_name} · Kel. {pkg.kelurahan}</p>
            {pkg.delivery_proof && (
              <p className="text-body-md">
                Diterima {formatWaktuLengkap(pkg.delivery_proof.timestamp)} oleh {pkg.current_holder_name}
                {pkg.has_anomaly ? ". Bukti ini termasuk kejanggalan yang sedang ditinjau." : "."}
              </p>
            )}
          </div>
          <CustodyTrail steps={trailSteps(pkg.kelurahan, snapshot.logs.filter((l) => l.package_id === pkg.id), { staff: true, flagLast: pkg.has_anomaly })} />
        </div>
      ) : (
        <EmptyState title="Paket tidak ditemukan">Kode {d.package_id} tidak ada di data.</EmptyState>
      )}

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <h3 className="text-title-md">Tanggapan & status</h3>
        <Field label="Tanggapan untuk warga" hint="Wajib diisi saat menandai selesai.">
          {(p) => <TextArea {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="Tulis hasil pengecekan dan langkah berikutnya" />}
        </Field>
        <div className="flex flex-wrap gap-2">
          {d.status !== "DIPROSES" && <Button variant="secondary" icon="pending" disabled={busy} onClick={() => set("DIPROSES")}>Tandai diproses</Button>}
          {d.status === "DIPROSES" && <Button variant="secondary" icon="send" disabled={busy || note.trim().length < 5} onClick={() => set("DIPROSES")}>Kirim tanggapan</Button>}
          {d.status !== "SELESAI" && <Button icon="task_alt" disabled={busy} onClick={() => set("SELESAI")}>Tandai selesai</Button>}
          {d.status === "SELESAI" && <Button variant="secondary" icon="refresh" disabled={busy} onClick={() => set("DIPROSES")}>Buka kembali</Button>}
        </div>
        <p role="status" className="text-body-md">{msg}</p>
      </div>
    </section>
  );
}
