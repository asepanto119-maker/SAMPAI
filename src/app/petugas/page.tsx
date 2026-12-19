"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { isDelayed, stageAgeMs } from "@/lib/domain/rules";
import { formatAngka, formatDateKey, formatDurasi, formatWita, witaDateKey } from "@/lib/domain/format";
import { KELURAHAN } from "@/lib/seed/kelurahan";
import type { AppUser, Package } from "@/lib/domain/types";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, DelayBadge, PackageCode, PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { HomeHint } from "@/components/HomeHint";
import { navigationUrl } from "@/lib/domain/location";

export default function PetugasHome() {
  const app = useAppData();
  const { user, load, loadError } = app;
  if (!user) return null;
  if (load === "error") return <ErrorState title="Data paket gagal dimuat">{loadError} Periksa koneksi lalu muat ulang halaman.</ErrorState>;
  if (load !== "ready") return <LoadingState what="daftar paket" />;
  if (user.role === "petugas_gudang") return <GudangHome />;
  if (user.role === "petugas_kelurahan") return <KelurahanHome user={user} />;
  return <AgenHome user={user} />;
}

function Stat({ value, label, tone = "default" }: { value: number; label: string; tone?: "default" | "warning" | "success" }) {
  const color = tone === "warning" ? "text-on-warning-soft" : tone === "success" ? "text-on-success-soft" : "text-navy";
  return (
    <div className="flex flex-col">
      <span className={`font-display text-headline-lg tabular-nums ${color}`}>{formatAngka(value)}</span>
      <span className="text-label-sm text-muted">{label}</span>
    </div>
  );
}

function ScanCta() {
  return (
    <ButtonLink href="/petugas/scan" size="lg" icon="qr_code_scanner" block>
      Scan QR paket
    </ButtonLink>
  );
}

/* ---------- Petugas Gudang (layar 12) ---------- */
function GudangHome() {
  const { snapshot, now } = useAppData();
  const today = witaDateKey(now);
  const rows = useMemo(() => {
    return KELURAHAN.map((k) => {
      const list = snapshot.packages.filter((p) => p.kelurahan === k.name);
      return {
        kel: k,
        waiting: list.filter((p) => p.status === "TERVALIDASI").length,
        outToday: snapshot.logs.filter((l) => l.status_after === "KELUAR_GUDANG" && witaDateKey(l.timestamp) === today && list.some((p) => p.id === l.package_id)).length,
      };
    }).sort((a, b) => b.waiting - a.waiting);
  }, [snapshot, today]);
  const totalWaiting = rows.reduce((s, r) => s + r.waiting, 0);
  const totalOut = rows.reduce((s, r) => s + r.outToday, 0);

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="ringkas" className="rounded-lg border border-border bg-surface p-4">
        <h1 id="ringkas" className="text-headline-md">Gudang Penyalur Panaikang</h1>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Stat value={totalWaiting} label="Paket menunggu berangkat" />
          <Stat value={totalOut} label="Keluar gudang hari ini" tone="success" />
        </div>
      </section>
      <ScanCta />
      <section aria-labelledby="batch">
        <h2 id="batch" className="text-title-md">Batch QR per kelurahan</h2>
        <p className="text-body-md text-muted">QR hanya berisi kode paket acak, tanpa NIK. Cetak lalu tempel pada karung/kardus paket.</p>
        <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-surface">
          {rows.map((r) => (
            <li key={r.kel.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-label-lg">Kel. {r.kel.name}</p>
                <p className="text-body-md text-muted">
                  {formatAngka(r.waiting)} menunggu · {formatAngka(r.outToday)} keluar hari ini
                </p>
              </div>
              {r.waiting > 0 ? (
                <ButtonLink href={`/petugas/gudang/cetak?kel=${encodeURIComponent(r.kel.name)}`} variant="secondary" icon="print" aria-label={`Cetak QR batch Kel. ${r.kel.name}`}>
                  Cetak QR
                </ButtonLink>
              ) : (
                <span className="text-body-md text-muted">Semua sudah berangkat</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- Petugas Kelurahan ---------- */
function KelurahanHome({ user }: { user: AppUser }) {
  const { snapshot, now } = useAppData();
  const mine = snapshot.packages.filter((p) => p.kelurahan === user.kelurahan);
  const incoming = mine.filter((p) => p.status === "KELUAR_GUDANG").sort((a, b) => a.stage_entered_at - b.stage_entered_at);
  const atOffice = mine.filter((p) => p.status === "DI_KELURAHAN").sort((a, b) => a.stage_entered_at - b.stage_entered_at);
  const verify = mine.filter((p) => p.needs_verification);

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="ringkas" className="rounded-lg border border-border bg-surface p-4">
        <h1 id="ringkas" className="text-headline-md">Kantor Kel. {user.kelurahan}</h1>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat value={incoming.length} label="Dalam perjalanan dari gudang" />
          <Stat value={atOffice.length} label="Di kantor, belum diambil" />
          <Stat value={verify.length} label="Perlu verifikasi" tone={verify.length ? "warning" : "default"} />
        </div>
      </section>
      <ScanCta />
      <Link
        href="/petugas/alamat"
        className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:border-primary hover:bg-primary-soft/50"
      >
        <Icon name="edit_location" size={24} className="text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-label-lg">Data Alamat Pengantaran</span>
          <span className="block text-body-md text-muted">Lengkapi lokasi rumah dan patokan penerima dari Perlinsos</span>
        </span>
        <Icon name="chevron_right" size={20} className="text-muted" />
      </Link>
      <PackageSection title="Dalam perjalanan dari gudang" hint="Scan QR saat paket tiba untuk mencatat serah terima." list={incoming} now={now} empty="Tidak ada paket yang sedang dikirim dari gudang ke kelurahan ini." />
      <PackageSection title="Di kantor kelurahan" hint="Serahkan ke Agen Perlinsos: agen memindai QR saat mengambil paket." list={atOffice} now={now} empty="Semua paket sudah diambil Agen Perlinsos." />
      {verify.length > 0 && (
        <PackageSection title="Perlu verifikasi kelurahan" hint="Sudah 2 kali dijadwalkan ulang. Hubungi keluarga penerima melalui RT/RW." list={verify} now={now} empty="" />
      )}
    </div>
  );
}

function PackageSection({ title, hint, list, now, empty }: { title: string; hint: string; list: Package[]; now: number; empty: string }) {
  return (
    <section aria-label={title}>
      <h2 className="text-title-md">
        {title} <span className="text-muted">({formatAngka(list.length)})</span>
      </h2>
      <p className="text-body-md text-muted">{hint}</p>
      {list.length === 0 ? (
        <div className="mt-2">
          <EmptyState title="Tidak ada paket">{empty}</EmptyState>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface">
          {list.slice(0, 40).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
              <PackageCode code={p.id} />
              <span className="text-body-md text-muted">{p.recipient_masked_name}</span>
              {p.priority_reason && <PriorityBadge reason={p.priority_reason} />}
              {isDelayed(p, now) && <DelayBadge label={`Terlambat · ${formatDurasi(stageAgeMs(p, now))}`} />}
            </li>
          ))}
          {list.length > 40 && <li className="p-3 text-body-md text-muted">dan {formatAngka(list.length - 40)} paket lain</li>}
        </ul>
      )}
    </section>
  );
}

/* ---------- Agen Perlinsos (layar 1) ---------- */
type Filter = "semua" | "prioritas" | "terlambat";

function AgenHome({ user }: { user: AppUser }) {
  const { snapshot, anomalies, now } = useAppData();
  const [filter, setFilter] = useState<Filter>("semua");
  const [showAllReverify, setShowAllReverify] = useState(false);
  const today = witaDateKey(now);

  const held = snapshot.packages.filter((p) => p.current_holder_uid === user.uid);
  const reverify = useMemo(() => {
    const openAnom = anomalies.filter((a) => a.status !== "RESOLVED");
    return held
      .filter((p) => p.status === "DITERIMA_WARGA" && p.has_anomaly)
      .map((p) => {
        const anom = openAnom.find((a) => a.affected_package_ids.includes(p.id));
        const lastFollowUp = anom?.history.slice().reverse().find((h) => h.action === "VERIFIKASI_ULANG" || h.action === "ESKALASI");
        return { pkg: p, anom, lastFollowUp };
      })
      .sort((a, b) => (b.lastFollowUp?.at ?? b.pkg.last_updated_at) - (a.lastFollowUp?.at ?? a.pkg.last_updated_at));
  }, [held, anomalies]);
  const active = held.filter((p) => p.status === "DALAM_PENGANTARAN" || (p.status === "DIJADWALKAN_ULANG" && p.next_visit && p.next_visit.date <= today));
  const later = held.filter((p) => p.status === "DIJADWALKAN_ULANG" && !(p.next_visit && p.next_visit.date <= today));
  const doneToday = held.filter((p) => p.status === "DITERIMA_WARGA" && !p.has_anomaly && witaDateKey(p.delivery_proof?.timestamp ?? 0) === today);

  // Prioritas lansia/disabilitas selalu di atas, lalu yang terlambat, lalu yang paling lama dipegang.
  const sorted = [...active].sort((a, b) => {
    const pa = a.priority_home_delivery ? 0 : 1;
    const pb = b.priority_home_delivery ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const da = isDelayed(a, now) ? 0 : 1;
    const db = isDelayed(b, now) ? 0 : 1;
    if (da !== db) return da - db;
    return a.stage_entered_at - b.stage_entered_at;
  });
  const counts = { semua: sorted.length, prioritas: sorted.filter((p) => p.priority_home_delivery).length, terlambat: sorted.filter((p) => isDelayed(p, now)).length };
  const shown = filter === "prioritas" ? sorted.filter((p) => p.priority_home_delivery) : filter === "terlambat" ? sorted.filter((p) => isDelayed(p, now)) : sorted;

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="ringkas" className="rounded-lg border border-border bg-surface p-4">
        <h1 id="ringkas" className="text-headline-md">Daftar antar hari ini</h1>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat value={active.length} label="Harus diantar" />
          <Stat value={doneToday.length} label="Selesai hari ini" tone="success" />
          <Stat value={later.length} label="Dijadwalkan ulang" tone={later.length ? "warning" : "default"} />
        </div>
      </section>
      <ScanCta />

      {reverify.length > 0 && (() => {
        const previewLimit = 2;
        const visibleReverify = showAllReverify ? reverify : reverify.slice(0, previewLimit);
        const hiddenCount = reverify.length - visibleReverify.length;
        return (
          <section aria-labelledby="verifikasi-ulang" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="verifikasi-ulang" className="flex items-center gap-2 text-title-md text-danger-strong">
                <Icon name="warning" size={20} /> Perlu verifikasi ulang ({formatAngka(reverify.length)})
              </h2>
              {reverify.length > previewLimit && (
                <button
                  type="button"
                  onClick={() => setShowAllReverify((v) => !v)}
                  aria-expanded={showAllReverify}
                  className="text-label-md text-danger-strong underline underline-offset-2"
                >
                  {showAllReverify ? "Ringkas" : "Lihat semua"}
                </button>
              )}
            </div>
            <ul className="flex flex-col gap-3">
              {visibleReverify.map(({ pkg: p, anom, lastFollowUp }) => {
                const badgeLabel =
                  anom?.status === "ESCALATED"
                    ? "Audit lapangan"
                    : anom?.status === "INVESTIGATING"
                      ? "Diminta verifikasi ulang Dinsos"
                      : "Foto bukti meragukan";
                const reasonText = lastFollowUp?.note
                  ? `Catatan Dinsos: ${lastFollowUp.note}`
                  : p.delivery_proof?.ai_note
                    ? `Pemeriksaan foto: ${p.delivery_proof.ai_note}`
                    : anom?.rule_summary ?? "Ambil ulang foto bukti terima dengan paket bansos terlihat jelas.";
                return (
                  <li key={p.id} className="rounded-lg border border-danger bg-danger-soft/40 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <PackageCode code={p.id} size="lg" />
                      <Badge tone="danger" icon="warning">{badgeLabel}</Badge>
                    </div>
                    <p className="mt-2 text-title-md">{p.recipient_masked_name.replace(/\(RT (\d+)\)/, `(${p.rt_rw})`)}</p>
                    <p className="mt-1 text-body-md text-on-danger-soft">{reasonText}</p>
                    <div className="mt-3">
                      <ButtonLink href={`/petugas/antar/${p.id}`} size="lg" icon="photo_camera" block>
                        Kirim ulang bukti
                      </ButtonLink>
                    </div>
                  </li>
                );
              })}
            </ul>
            {reverify.length > previewLimit && (
              <button
                type="button"
                onClick={() => setShowAllReverify((v) => !v)}
                aria-expanded={showAllReverify}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-danger/40 bg-surface px-4 text-label-lg text-danger-strong hover:bg-danger-soft/30"
              >
                <Icon
                  name="chevron_right"
                  size={20}
                  className={showAllReverify ? "-rotate-90 transition-transform" : "rotate-90 transition-transform"}
                />
                {showAllReverify ? "Tampilkan lebih sedikit" : `Lihat ${formatAngka(hiddenCount)} paket lainnya`}
              </button>
            )}
          </section>
        );
      })()}

      <section aria-labelledby="daftar">
        <h2 id="daftar" className="text-title-md">Pengantaran</h2>
        <div role="group" aria-label="Saring daftar antar" className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {(["semua", "prioritas", "terlambat"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`min-h-12 shrink-0 rounded-full border px-4 text-label-lg ${filter === f ? "border-navy bg-navy text-on-navy" : "border-border-strong bg-surface hover:bg-primary-soft"}`}
            >
              {f === "semua" ? "Semua" : f === "prioritas" ? "Prioritas lansia & disabilitas" : "Terlambat"} ({counts[f]})
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon="task_alt" title={filter === "semua" ? "Belum ada paket yang Anda pegang" : "Tidak ada paket di saringan ini"} action={filter === "semua" ? <ButtonLink href="/petugas/scan" variant="secondary" icon="qr_code_scanner">Scan paket di kantor kelurahan</ButtonLink> : undefined}>
              {filter === "semua" ? "Ambil paket di kantor kelurahan dengan memindai QR-nya. Paket akan muncul di sini." : "Pilih saringan Semua untuk melihat seluruh paket."}
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {shown.map((p) => (
              <DeliveryCard key={p.id} p={p} now={now} />
            ))}
          </ul>
        )}
      </section>

      {later.length > 0 && (
        <section aria-labelledby="nanti">
          <h2 id="nanti" className="text-title-md">Kunjungan berikutnya</h2>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface">
            {later.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                <PackageCode code={p.id} />
                <span className="text-body-md">{p.recipient_masked_name}</span>
                <Badge tone="warning" icon="event_repeat">
                  {p.next_visit ? `${formatDateKey(p.next_visit.date)} · ${p.next_visit.session.toLowerCase()}` : "Dijadwalkan ulang"}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {doneToday.length > 0 && (
        <section aria-labelledby="selesai">
          <h2 id="selesai" className="text-title-md">Selesai hari ini</h2>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface">
            {doneToday.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                <PackageCode code={p.id} />
                <span className="text-body-md">{p.recipient_masked_name}</span>
                <Badge tone="success" icon="check_circle">
                  Diterima · {formatWita(p.delivery_proof!.timestamp)}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function DeliveryCard({ p, now }: { p: Package; now: number }) {
  const { locById } = useAppData();
  const home = locById.get(p.id);
  const late = isDelayed(p, now);
  return (
    <li className={`rounded-lg border bg-surface p-4 ${p.priority_home_delivery ? "border-warning" : "border-border"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <PackageCode code={p.id} size="lg" />
        {p.priority_reason && <PriorityBadge reason={p.priority_reason} />}
        {late && <DelayBadge />}
        {p.status === "DIJADWALKAN_ULANG" && <StatusBadge status={p.status} />}
      </div>
      <p className="mt-2 text-title-md">{p.recipient_masked_name.replace(/\(RT (\d+)\)/, `(${p.rt_rw})`)}</p>
      <p className="text-body-md text-muted">
        {p.item_type} · Kel. {p.kelurahan}
      </p>
      {p.reschedule_count > 0 && (
        <p className="mt-1 flex items-center gap-1 text-body-md text-on-warning-soft">
          <Icon name="event_repeat" size={16} /> Kunjungan ke-{p.reschedule_count + 1}
        </p>
      )}
      {home && <HomeHint home={home} compact />}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {home ? (
          <a
            href={navigationUrl(home)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-border-strong text-label-lg hover:bg-primary-soft"
            aria-label={`Navigasi ke rumah ${p.recipient_masked_name} di Google Maps (tab baru)`}
          >
            <Icon name="directions" size={20} /> Navigasi
          </a>
        ) : (
          <span className="inline-flex min-h-12 items-center justify-center rounded-md border border-dashed border-border-strong px-2 text-center text-body-md text-muted">Lokasi belum ada</span>
        )}
        <Link href={`/petugas/antar/${p.id}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary text-label-lg text-on-primary hover:bg-primary-strong">
          <Icon name="photo_camera" size={20} /> Antar & bukti
        </Link>
      </div>
    </li>
  );
}
