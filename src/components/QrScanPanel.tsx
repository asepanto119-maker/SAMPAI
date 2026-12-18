"use client";

import { useEffect, useRef, useState } from "react";
import { normalizePackageCode } from "@/lib/domain/codes";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

type CameraState = "off" | "starting" | "on" | "error";

/**
 * Pemindai QR kamera bersama (petugas & warga). Hanya kode paket yang valid diteruskan ke `onCode`;
 * kamera ditutup otomatis setelah terbaca atau saat komponen dilepas.
 */
export function QrScanPanel({
  onCode,
  prompt = "Arahkan kamera ke QR pada paket.",
  fallback,
}: {
  onCode: (code: string) => void;
  prompt?: string;
  /** Kalimat cadangan bila kamera gagal, mis. "Ketik kode paket di bawah." */
  fallback: string;
}) {
  const [camera, setCamera] = useState<CameraState>("off");
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<{ stop(): void; destroy(): void } | null>(null);
  const attemptRef = useRef(0);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  const release = () => {
    attemptRef.current += 1;
    scannerRef.current?.stop();
    scannerRef.current?.destroy();
    scannerRef.current = null;
  };
  const stop = () => {
    release();
    setCamera("off");
  };
  useEffect(() => () => release(), []);

  const start = async () => {
    const attempt = ++attemptRef.current;
    setError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamera("error");
      setError(`Kamera hanya bisa dibuka lewat alamat aman (https). ${fallback}`);
      return;
    }
    setCamera("starting");
    try {
      const { default: QrScanner } = await import("qr-scanner");
      if (attempt !== attemptRef.current || !videoRef.current) return;
      const videoEl = videoRef.current;
      videoEl.style.removeProperty("opacity");
      videoEl.style.removeProperty("width");
      videoEl.style.removeProperty("height");
      const scanner = new QrScanner(
        videoEl,
        (r) => {
          const c = normalizePackageCode(r.data);
          if (c) {
            stop();
            onCodeRef.current(c);
          }
        },
        { returnDetailedScanResult: true, highlightScanRegion: true, highlightCodeOutline: true, preferredCamera: "environment" },
      );
      scannerRef.current = scanner;
      await scanner.start();
      if (attempt !== attemptRef.current) {
        scanner.stop();
        scanner.destroy();
        return;
      }
      setCamera("on");
    } catch (e) {
      if (attempt !== attemptRef.current) return;
      setCamera("error");
      const msg = String((e as Error)?.message ?? e).toLowerCase();
      setError(
        msg.includes("permission") || msg.includes("notallowed")
          ? `Izin kamera ditolak. Izinkan kamera di pengaturan peramban. ${fallback}`
          : `Kamera tidak bisa dibuka di perangkat ini. ${fallback}`,
      );
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-navy">
        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline aria-label="Tampilan kamera pemindai QR" />
        {camera !== "on" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-navy p-6 text-center text-on-navy">
            <Icon name="qr_code_2" size={64} className="text-on-navy-muted" />
            <p className="text-body-lg">{prompt}</p>
            <Button size="lg" icon="photo_camera" onClick={start} disabled={camera === "starting"}>
              {camera === "starting" ? "Membuka kamera…" : "Buka kamera"}
            </Button>
          </div>
        )}
      </div>
      {camera === "on" && (
        <Button variant="secondary" onClick={stop} icon="close">
          Tutup kamera
        </Button>
      )}
      {error && (
        <p role="alert" className="text-body-md text-danger-strong">
          {error}
        </p>
      )}
      <p className="flex items-center gap-2 text-body-md text-muted">
        <Icon name="shield" size={18} /> QR hanya berisi kode paket acak, tanpa NIK.
      </p>
    </div>
  );
}
