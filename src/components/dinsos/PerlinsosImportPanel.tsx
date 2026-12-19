"use client";

import { useState } from "react";
import { useAppData } from "@/lib/app-context";
import { PERLINSOS_PERIODS, getMockPerlinsosList } from "@/lib/domain/perlinsos";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Badge, PackageCode } from "@/components/ui/Badge";

export function PerlinsosImportPanel() {
  const { importPerlinsos } = useAppData();
  const [period, setPeriod] = useState<string>(PERLINSOS_PERIODS[0].id);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number; codes: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewCount = getMockPerlinsosList(period).length;

  const handleImport = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    const r = await importPerlinsos(period);
    setBusy(false);
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    setResult({
      imported: r.imported,
      skipped: r.skipped,
      codes: r.packages.map((p) => p.id),
    });
  };

  return (
    <section
      aria-labelledby="impor-perlinsos"
      className="mb-6 flex flex-col gap-4 rounded-xl border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="impor-perlinsos" className="text-headline-md">
              Impor daftar penerima layak
            </h2>
            <Badge tone="info">Daftar penerima dari Perlinsos (data simulasi)</Badge>
          </div>
          <p className="mt-1 text-body-md text-muted">
            Pilih periode penyaluran, lalu ambil daftar penerima layak dari Perlinsos. Sistem otomatis membuat paket dan kode QR per penerima (tanpa NIK). Versi produksi terhubung ke Perlinsos lewat SPLP.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:w-72">
          <Field label="Periode penyaluran">
            {(p) => (
              <Select {...p} value={period} onChange={(e) => { setPeriod(e.target.value); setResult(null); setError(null); }}>
                {PERLINSOS_PERIODS.map((per) => (
                  <option key={per.id} value={per.id}>
                    {per.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Button type="button" size="lg" icon="download" disabled={busy} onClick={() => void handleImport()}>
          {busy ? "Mengambil daftar…" : `Ambil daftar dari Perlinsos (${previewCount} penerima)`}
        </Button>
      </div>

      <p className="flex items-start gap-2 text-body-md text-muted">
        <Icon name="lock" size={16} className="mt-0.5 shrink-0" />
        Data yang diterima hanya ID acak, nama (disamarkan otomatis), kelurahan, RT/RW, dan jenis bantuan. Tidak ada NIK.
      </p>

      <div aria-live="polite">
        {error && <p role="alert" className="text-body-md text-danger-strong">{error}</p>}
        {result && (
          <div className="flex flex-col gap-2 rounded-lg bg-success-soft p-4 text-on-success-soft">
            <p className="text-label-lg">
              {result.imported > 0
                ? `${result.imported} paket dan kode QR baru dibuat dari daftar penerima dari Perlinsos (data simulasi).`
                : `Seluruh ${result.skipped} penerima untuk periode ${period} sudah pernah diimpor sebelumnya.`}
            </p>
            {result.imported > 0 && (
              <>
                <div className="flex flex-wrap gap-2">
                  {result.codes.map((c) => (
                    <PackageCode key={c} code={c} size="sm" />
                  ))}
                </div>
                <p className="text-body-md">
                  Alamat pengantaran penerima baru belum terisi. Lengkapi alamat dan patokan rumah di daftar di bawah sebelum paket masuk pengantaran.
                  {result.skipped > 0 ? ` (${result.skipped} data duplikat dilewati.)` : ""}
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
