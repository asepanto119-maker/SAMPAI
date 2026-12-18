"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAppData } from "@/lib/app-context";
import { normalizePackageCode } from "@/lib/domain/codes";
import { planHandover, STATUS_LABEL } from "@/lib/domain/status";
import { formatWita } from "@/lib/domain/format";
import { GUDANG, kelurahanByName } from "@/lib/seed/kelurahan";
import { useLocation } from "@/lib/use-location";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { PackageCode, PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { LocationRow } from "@/components/LocationRow";
import { ErrorState, LoadingState } from "@/components/ui/States";

export default function ScanPage() {
  return (
    <Suspense fallback={<LoadingState what="pemindai" />}>
      <Scan />
    </Suspense>
  );
}

type Result = { kind: "ok"; text: string; queued: boolean } | { kind: "error"; text: string } | null;

function Scan() {
  const app = useAppData();
  const { user, pkgById, load, handover, mode, status } = app;
  const params = useSearchParams();
  const [code, setCode] = useState<string | null>(() => normalizePackageCode(params.get("kode") ?? ""));
  const [manual, setManual] = useState(params.get("kode") ?? "");
  const [manualError, setManualError] = useState<string | null>(null);
  const [camera, setCamera] = useState<"off" | "starting" | "on" | "error">("off");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<{ stop(): void; destroy(): void } | null>(null);
  const mountIdRef = useRef(0);

  const pkg = code ? pkgById.get(code) : undefined;
  const plan = pkg && user ? planHandover(pkg, user) : null;

  const simTarget = useMemo(() => {
    if (!user) return null;
    if (user.role === "petugas_gudang") return GUDANG.point;
    const k = kelurahanByName(pkg?.kelurahan ?? user.kelurahan ?? "");
    return k?.office ?? null;
  }, [user, pkg]);
  const loc = useLocation(simTarget, mode === "server" && !status?.quick_login);

  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const stopCamera = () => {
    mountIdRef.current += 1;
    scannerRef.current?.stop();
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setCamera("off");
  };
  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    const attemptId = ++mountIdRef.current;
    setCameraError(null);
    setCamera("starting");
    try {
      const { default: QrScanner } = await import("qr-scanner");
      if (attemptId !== mountIdRef.current || !videoRef.current) return;
      const videoEl = videoRef.current;
      videoEl.style.removeProperty("opacity");
      videoEl.style.removeProperty("width");
      videoEl.style.removeProperty("height");
      const scanner = new QrScanner(
        videoEl,
        (r) => {
          const c = normalizePackageCode(r.data);
          if (c) {
            setCode(c);
            setResult(null);
            stopCamera();
          }
        },
        { returnDetailedScanResult: true, highlightScanRegion: true, highlightCodeOutline: true, preferredCamera: "environment" },
      );
      scannerRef.current = scanner;
      await scanner.start();
      if (attemptId !== mountIdRef.current) {
        scanner.stop();
        scanner.destroy();
        return;
      }
      setCamera("on");
    } catch (e) {
      if (attemptId !== mountIdRef.current) return;
      setCamera("error");
      const msg = String((e as Error)?.message ?? e);
      setCameraError(
        msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("notallowed")
          ? "Izin kamera ditolak. Izinkan kamera di pengaturan peramban, atau ketik kode paket di bawah."
          : "Kamera tidak bisa dibuka di perangkat ini. Ketik kode paket di bawah.",
      );
    }
  };

  const confirm = async () => {
    if (!pkg || !plan?.ok) return;
    setBusy(true);
    const r = await handover(pkg.id, loc.point);
    setBusy(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (r.ok) {
      setResult({
        kind: "ok",
        queued: Boolean(r.queued),
        text: r.queued
          ? `Serah terima ${pkg.id} disimpan di perangkat dan akan dikirim otomatis saat sinyal kembali.`
          : `Serah terima ${pkg.id} tercatat: ${plan.plan.route}, ${formatWita(Date.now())}.`,
      });
      setCode(null);
      setManual("");
    } else {
      setResult({ kind: "error", text: r.reason });
    }
  };

  if (load === "error") return <ErrorState title="Data paket gagal dimuat">Muat ulang halaman setelah koneksi kembali.</ErrorState>;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <Link href="/petugas" className="inline-flex h-12 w-12 items-center justify-center rounded-md hover:bg-primary-soft" aria-label="Kembali ke daftar tugas">
          <Icon name="arrow_back" size={24} />
        </Link>
        <h1 className="text-headline-lg">Scan QR paket</h1>
      </div>

      <div aria-live="polite">
        {result?.kind === "ok" && (
          <div role="status" className={`flex gap-3 rounded-lg p-4 ${result.queued ? "bg-warning-soft text-on-warning-soft" : "bg-success-soft text-on-success-soft"}`}>
            <Icon name={result.queued ? "cloud_off" : "check_circle"} size={24} />
            <p className="text-body-lg">{result.text}</p>
          </div>
        )}
        {result?.kind === "error" && <ErrorState title="Serah terima ditolak">{result.text}</ErrorState>}
      </div>

      {!pkg && (
        <section aria-labelledby="pemindai" className="flex flex-col gap-3">
          <h2 id="pemindai" className="sr-only">Pemindai kamera</h2>
          <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-navy">
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline aria-label="Tampilan kamera pemindai QR" />
            {camera !== "on" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-navy p-6 text-center text-on-navy">
                <Icon name="qr_code_2" size={64} className="text-on-navy-muted" />
                <p className="text-body-lg">Arahkan kamera ke QR pada paket.</p>
                <Button size="lg" icon="photo_camera" onClick={startCamera} disabled={camera === "starting"}>
                  {camera === "starting" ? "Membuka kamera…" : "Buka kamera"}
                </Button>
              </div>
            )}
          </div>
          {camera === "on" && (
            <Button variant="secondary" onClick={stopCamera} icon="close">
              Tutup kamera
            </Button>
          )}
          {cameraError && <p role="alert" className="text-body-md text-danger-strong">{cameraError}</p>}
          <p className="flex items-center gap-2 text-body-md text-muted">
            <Icon name="shield" size={18} /> QR hanya berisi kode paket acak, tanpa NIK.
          </p>

          <form
            className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
            onSubmit={(e) => {
              e.preventDefault();
              const c = normalizePackageCode(manual);
              if (!c) {
                setManualError("Format kode: PKT-XXXX-XX, misalnya PKT-7F3K-21.");
                return;
              }
              if (load === "ready" && !pkgById.get(c)) {
                setManualError(`Kode ${c} tidak ditemukan di data penyaluran.`);
                return;
              }
              setManualError(null);
              setResult(null);
              setCode(c);
              stopCamera();
            }}
          >
            <Field label="Ketik kode paket" hint="Dipakai bila kamera bermasalah atau QR rusak." error={manualError}>
              {(p) => <TextInput {...p} value={manual} onChange={(e) => setManual(e.target.value)} placeholder="PKT-XXXX-XX" autoCapitalize="characters" autoComplete="off" className="font-mono uppercase" />}
            </Field>
            <Button type="submit" variant="secondary" icon="search">
              Cari paket
            </Button>
          </form>
        </section>
      )}

      {code && load !== "ready" && <LoadingState what="data paket" />}

      {pkg && user && (
        <section aria-labelledby="konfirmasi" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-on-success-soft">
            <Icon name="check_circle" size={20} />
            <p className="text-label-lg">QR terbaca</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="konfirmasi">
              <PackageCode code={pkg.id} size="lg" />
            </h2>
            <StatusBadge status={pkg.status} />
            {pkg.priority_reason && <PriorityBadge reason={pkg.priority_reason} />}
          </div>

          {plan?.ok ? (
            <>
              <div className="flex items-center gap-3 rounded-lg bg-primary-soft p-3 text-on-primary-soft">
                <Icon name="swap_horiz" size={24} />
                <p className="text-title-md">{plan.plan.route}</p>
              </div>
              <dl className="grid grid-cols-1 gap-3 text-body-md sm:grid-cols-2">
                <div>
                  <dt className="text-label-sm text-muted">Isi paket</dt>
                  <dd className="text-body-lg">{pkg.item_type}</dd>
                </div>
                <div>
                  <dt className="text-label-sm text-muted">Penerima</dt>
                  <dd className="text-body-lg">{pkg.recipient_masked_name}</dd>
                </div>
                {plan.plan.to === "KELUAR_GUDANG" ? (
                  <>
                    <div>
                      <dt className="text-label-sm text-muted">Diberangkatkan oleh</dt>
                      <dd className="text-body-lg">{user.name}</dd>
                    </div>
                    <div>
                      <dt className="text-label-sm text-muted">Tujuan</dt>
                      <dd className="text-body-lg">Kantor Kel. {pkg.kelurahan}</dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <dt className="text-label-sm text-muted">Diserahkan oleh</dt>
                      <dd className="text-body-lg">{pkg.current_holder_name ?? "Gudang"}</dd>
                    </div>
                    <div>
                      <dt className="text-label-sm text-muted">Diterima oleh</dt>
                      <dd className="text-body-lg">{user.name}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt className="text-label-sm text-muted">Waktu</dt>
                  <dd className="font-mono text-mono-md">{formatWita(clock)}</dd>
                </div>
              </dl>
              <LocationRow loc={loc} />
              <Button size="lg" block icon="task_alt" onClick={confirm} disabled={busy || loc.state !== "siap"}>
                {busy ? "Mencatat…" : `Konfirmasi serah terima`}
              </Button>
              {loc.state !== "siap" && <p className="text-body-md text-muted">Tombol aktif setelah lokasi GPS tertangkap.</p>}
            </>
          ) : (
            <ErrorState title="Paket tidak bisa diserahterimakan oleh peran Anda">
              {plan && !plan.ok ? plan.reason : ""} Status saat ini: {STATUS_LABEL[pkg.status]}.
            </ErrorState>
          )}
          <Button
            variant="ghost"
            icon="qr_code_scanner"
            onClick={() => {
              setCode(null);
              setManual("");
              setResult(null);
            }}
          >
            Pindai paket lain
          </Button>
        </section>
      )}
    </div>
  );
}
