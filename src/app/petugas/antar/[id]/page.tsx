"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { canDeliver, canReschedule } from "@/lib/domain/status";
import { formatTanggal, formatWita } from "@/lib/domain/format";
import { useLocation } from "@/lib/use-location";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, PackageCode, PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { LocationRow } from "@/components/LocationRow";
import { PhotoCapture, type CapturedPhoto } from "@/components/PhotoCapture";
import { HomeHint } from "@/components/HomeHint";

type Face = { state: "belum" } | { state: "memeriksa" } | { state: "cocok"; score: number } | { state: "tidak"; score: number };

export default function BuktiTerimaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const app = useAppData();
  const { user, pkgById, locById, load, deliver, mode, status } = app;
  const pkg = pkgById.get(decodeURIComponent(id));
  const home = pkg ? locById.get(pkg.id) : undefined;
  const [face, setFace] = useState<Face>({ state: "belum" });
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ queued: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loc = useLocation(home ?? null, mode === "server" && !status?.quick_login);

  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  if (load !== "ready") return <LoadingState what="data paket" />;
  if (!pkg || !user) {
    return <EmptyState icon="search" title="Paket tidak ditemukan" action={<ButtonLink href="/petugas" variant="secondary">Kembali ke daftar antar</ButtonLink>}>Kode {decodeURIComponent(id)} tidak ada di data penyaluran.</EmptyState>;
  }

  const allowed = canDeliver(pkg, user);
  const reschedulable = canReschedule(pkg, user);

  const runFace = (match: boolean) => {
    setFace({ state: "memeriksa" });
    // Simulasi layanan biometrik Dukcapil (SPLP). Tidak ada gambar wajah yang diambil atau disimpan.
    setTimeout(() => {
      const score = match ? +(0.9 + Math.random() * 0.09).toFixed(2) : +(0.31 + Math.random() * 0.2).toFixed(2);
      setFace(match ? { state: "cocok", score } : { state: "tidak", score });
    }, 1200);
  };

  const missing = [
    face.state !== "cocok" && "verifikasi wajah cocok",
    !photo && "foto serah terima",
    loc.state !== "siap" && "lokasi GPS",
  ].filter(Boolean) as string[];

  const submit = async () => {
    if (missing.length || !photo || !loc.point || face.state !== "cocok") return;
    setBusy(true);
    setError(null);
    const r = await deliver(pkg.id, { point: loc.point, face_verified: true, face_score: face.score }, photo.dataUrl, photo.stats);
    setBusy(false);
    if (r.ok) setDone({ queued: Boolean(r.queued) });
    else setError(r.reason);
  };

  const proof = pkg.delivery_proof;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <Link href="/petugas" className="inline-flex h-12 w-12 items-center justify-center rounded-md hover:bg-primary-soft" aria-label="Kembali ke daftar antar">
          <Icon name="arrow_back" size={24} />
        </Link>
        <h1 className="text-headline-lg">Bukti terima</h1>
      </div>

      <section aria-label="Data paket" className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <PackageCode code={pkg.id} size="lg" />
          <StatusBadge status={pkg.status} />
          {pkg.priority_reason && <PriorityBadge reason={pkg.priority_reason} />}
        </div>
        <p className="mt-2 text-headline-md">{pkg.recipient_masked_name.replace(/\(RT (\d+)\)/, `(${pkg.rt_rw})`)}</p>
        <p className="text-body-md text-muted">
          Kel. {pkg.kelurahan} · {pkg.item_type}
        </p>
        {home && <HomeHint home={home} />}
        <p className="mt-2 flex items-center gap-2 text-body-md text-muted">
          <Icon name="lock" size={16} /> Nama disamarkan sesuai UU PDP. NIK tidak ditampilkan.
        </p>
      </section>

      {done ? (
        <section aria-live="polite" className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
          <div className={`flex gap-3 rounded-md p-3 ${done.queued ? "bg-warning-soft text-on-warning-soft" : "bg-success-soft text-on-success-soft"}`}>
            <Icon name={done.queued ? "cloud_off" : "check_circle"} size={24} />
            <p className="text-body-lg">
              {done.queued
                ? "Bukti terima disimpan di perangkat (Menunggu sinkron) dan dikirim otomatis saat sinyal kembali."
                : `Bukti terima ${pkg.id} terkirim, ${formatWita(proof?.timestamp ?? Date.now())}.`}
            </p>
          </div>
          {!done.queued && proof && (
            <p className="flex items-center gap-2 text-body-md">
              <Icon name="policy" size={18} />
              Pemeriksaan foto:{" "}
              {proof.ai_check_status === "MENUNGGU" ? (
                <span className="text-muted">sedang diperiksa…</span>
              ) : proof.ai_check_status === "VALID" ? (
                <Badge tone="success" icon="check_circle">Foto jelas</Badge>
              ) : (
                <Badge tone="danger" icon="warning">Meragukan: {proof.ai_note}</Badge>
              )}
              {proof.ai_source && <span className="text-label-sm text-muted">({proof.ai_source === "gemini" ? "Gemini" : "pemeriksaan dasar"})</span>}
            </p>
          )}
          <ButtonLink href="/petugas" icon="list_alt" block size="lg">
            Kembali ke daftar antar
          </ButtonLink>
        </section>
      ) : !allowed.ok ? (
        <ErrorState title="Bukti terima tidak bisa dicatat" action={<ButtonLink href="/petugas" variant="secondary">Kembali</ButtonLink>}>
          {allowed.reason}
        </ErrorState>
      ) : (
        <>
          <section aria-labelledby="langkah" className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-4">
            <h2 id="langkah" className="sr-only">Langkah bukti terima</h2>

            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-3">
                <Icon name="face" size={22} className="mt-0.5 text-primary" />
                <div className="min-w-0 flex-1" aria-live="polite">
                  <p className="text-label-lg">Verifikasi wajah</p>
                  {face.state === "belum" && <p className="text-body-md text-muted">Simulasi layanan Dukcapil. Gambar wajah tidak disimpan, hanya hasil cocok atau tidak.</p>}
                  {face.state === "memeriksa" && <p className="text-body-md text-muted">Mencocokkan dengan data Dukcapil (simulasi)…</p>}
                  {face.state === "cocok" && (
                    <p className="text-body-md text-on-success-soft">
                      Cocok · skor {Math.round(face.score * 100)}% (simulasi Dukcapil)
                    </p>
                  )}
                  {face.state === "tidak" && (
                    <p className="text-body-md text-danger-strong">
                      Tidak cocok · skor {Math.round(face.score * 100)}%. Paket tidak boleh diserahkan. Ulangi atau jadwalkan ulang.
                    </p>
                  )}
                </div>
                {face.state === "cocok" && <Badge tone="success" icon="check_circle">Terverifikasi</Badge>}
              </div>
              {face.state !== "cocok" && (
                <div className="flex flex-wrap gap-2 pl-9">
                  <Button onClick={() => runFace(true)} disabled={face.state === "memeriksa"} icon="face">
                    {face.state === "tidak" ? "Ulangi verifikasi" : "Mulai verifikasi wajah"}
                  </Button>
                  <Button variant="ghost" onClick={() => runFace(false)} disabled={face.state === "memeriksa"}>
                    Coba skenario tidak cocok
                  </Button>
                </div>
              )}
            </div>

            <PhotoCapture label="Foto serah terima" hint="Paket terlihat jelas di tangan penerima atau di depan rumah." value={photo} onChange={setPhoto} />

            <LocationRow loc={loc} />

            <div className="flex items-start gap-3">
              <Icon name="schedule" size={22} className="mt-0.5 text-primary" />
              <div>
                <p className="text-label-lg">Waktu tercatat</p>
                <p className="font-mono text-mono-md">
                  {formatWita(clock)} · {formatTanggal(clock)}
                </p>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-2">
            {error && <ErrorState title="Bukti terima gagal dikirim">{error}</ErrorState>}
            <Button size="lg" block icon="send" onClick={submit} disabled={busy || missing.length > 0}>
              {busy ? "Mengirim…" : "Kirim bukti terima"}
            </Button>
            {missing.length > 0 && <p className="text-body-md text-muted">Belum lengkap: {missing.join(", ")}.</p>}
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-label-lg">Penerima tidak di rumah?</p>
            {reschedulable.ok ? (
              <ButtonLink href={`/petugas/antar/${pkg.id}/jadwal-ulang`} variant="secondary" icon="event_repeat" block className="mt-2">
                Jadwalkan ulang
              </ButtonLink>
            ) : (
              <p className="mt-1 text-body-md text-on-warning-soft">{reschedulable.reason}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
