"use client";

import Link from "next/link";
import { use, useMemo, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { canReschedule, MAX_RESCHEDULE } from "@/lib/domain/status";
import { formatDateKey, witaDateKey } from "@/lib/domain/format";
import type { VisitSession } from "@/lib/domain/types";
import { useLocation } from "@/lib/use-location";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { PackageCode, PriorityBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { LocationRow } from "@/components/LocationRow";
import { PhotoCapture, type CapturedPhoto } from "@/components/PhotoCapture";

const REASONS = ["Rumah kosong", "Penerima sedang ke luar kota", "Penerima sedang dirawat di rumah sakit", "Rumah tidak ditemukan di alamat"];
const SESSIONS: { v: VisitSession; label: string }[] = [
  { v: "PAGI", label: "Pagi (08.00 sampai 11.00 WITA)" },
  { v: "SIANG", label: "Siang (11.00 sampai 14.00 WITA)" },
  { v: "SORE", label: "Sore (14.00 sampai 17.00 WITA)" },
];

export default function JadwalUlangPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, pkgById, locById, load, reschedule, mode, now, status } = useAppData();
  const pkg = pkgById.get(decodeURIComponent(id));
  const [reason, setReason] = useState(REASONS[0]);
  const [session, setSession] = useState<VisitSession>("PAGI");
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => witaDateKey(now + (i + 1) * 86_400_000)), [now]);
  const [date, setDate] = useState<string | null>(null);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ queued: boolean; attempt: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loc = useLocation((pkg && locById.get(pkg.id)) ?? null, mode === "server" && !status?.quick_login);
  const chosenDate = date ?? dates[0];

  if (load !== "ready") return <LoadingState what="data paket" />;
  if (!pkg || !user) return <EmptyState title="Paket tidak ditemukan" action={<ButtonLink href="/petugas" variant="secondary">Kembali</ButtonLink>} />;
  const allowed = canReschedule(pkg, user);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <Link href={`/petugas/antar/${pkg.id}`} className="inline-flex h-12 w-12 items-center justify-center rounded-md hover:bg-primary-soft" aria-label="Kembali ke bukti terima">
          <Icon name="arrow_back" size={24} />
        </Link>
        <h1 className="text-headline-lg">Jadwalkan ulang</h1>
      </div>
      <section className="rounded-lg border border-border bg-surface p-4" aria-label="Data paket">
        <div className="flex flex-wrap items-center gap-2">
          <PackageCode code={pkg.id} size="lg" />
          {pkg.priority_reason && <PriorityBadge reason={pkg.priority_reason} />}
        </div>
        <p className="mt-1 text-title-md">{pkg.recipient_masked_name}</p>
        <p className="text-body-md text-muted">
          {done
            ? done.queued
              ? `Jadwal ulang ke-${done.attempt} dari maksimal ${MAX_RESCHEDULE} masuk antrean perangkat.`
              : `Jadwal ulang ke-${done.attempt} dari maksimal ${MAX_RESCHEDULE} tercatat.${done.attempt >= MAX_RESCHEDULE ? " Paket masuk daftar verifikasi kelurahan atau Dinsos." : ""}`
            : `Jadwal ulang ke-${pkg.reschedule_count + 1} dari maksimal ${MAX_RESCHEDULE}. Setelah itu paket diverifikasi kelurahan atau Dinsos.`}
        </p>
      </section>

      {done ? (
        <section aria-live="polite" className="flex flex-col gap-3">
          <div className={`flex gap-3 rounded-lg p-4 ${done.queued ? "bg-warning-soft text-on-warning-soft" : "bg-success-soft text-on-success-soft"}`}>
            <Icon name={done.queued ? "cloud_off" : "check_circle"} size={24} />
            <p className="text-body-lg">
              {done.queued
                ? `Jadwal ulang ke-${done.attempt} disimpan di perangkat dan dikirim saat sinyal kembali.`
                : `Jadwal ulang ke-${done.attempt} tersimpan. Kunjungan berikutnya: ${formatDateKey(chosenDate)}, sesi ${session.toLowerCase()}.`}
            </p>
          </div>
          <ButtonLink href="/petugas" size="lg" block icon="list_alt">
            Kembali ke daftar antar
          </ButtonLink>
        </section>
      ) : !allowed.ok ? (
        <ErrorState title="Tidak bisa dijadwalkan ulang">{allowed.reason}</ErrorState>
      ) : (
        <form
          className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!photo) {
              setError("Ambil foto depan rumah sebagai bukti kunjungan.");
              return;
            }
            setBusy(true);
            setError(null);
            const attempt = pkg.reschedule_count + 1;
            const r = await reschedule(pkg.id, { reason, date: chosenDate, session, point: loc.point }, photo.dataUrl);
            setBusy(false);
            if (r.ok) setDone({ queued: Boolean(r.queued), attempt });
            else setError(r.reason);
          }}
        >
          <Field label="Alasan">
            {(p) => (
              <Select {...p} value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            )}
          </Field>
          <PhotoCapture label="Foto depan rumah" hint="Bukti bahwa petugas sudah datang ke alamat penerima." value={photo} onChange={setPhoto} />
          <Field label="Tanggal kunjungan berikutnya">
            {(p) => (
              <Select {...p} value={chosenDate} onChange={(e) => setDate(e.target.value)}>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {formatDateKey(d)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-label-lg">Sesi kunjungan</legend>
            {SESSIONS.map((s) => (
              <label key={s.v} className={`flex min-h-12 items-center gap-3 rounded-md border px-3 ${session === s.v ? "border-primary bg-primary-soft" : "border-border-strong"}`}>
                <input type="radio" name="sesi" value={s.v} checked={session === s.v} onChange={() => setSession(s.v)} className="h-5 w-5 accent-[#1e5bef]" />
                <span className="text-body-lg">{s.label}</span>
              </label>
            ))}
          </fieldset>
          <LocationRow loc={loc} />
          {error && <p role="alert" className="text-body-md text-danger-strong">{error}</p>}
          <Button type="submit" size="lg" block icon="event_repeat" disabled={busy}>
            {busy ? "Menyimpan…" : "Jadwalkan ulang"}
          </Button>
        </form>
      )}
    </div>
  );
}
