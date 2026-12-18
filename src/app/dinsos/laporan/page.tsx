"use client";

import { useEffect, useMemo, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { buildReport, fallbackSummary, reportCsv, reportFacts } from "@/lib/report";
import { formatAngka, formatPersen, formatWaktuLengkap, witaDateKey } from "@/lib/domain/format";
import { ANOMALY_TYPE_LABEL } from "@/lib/domain/rules";
import { PageHeader } from "@/components/dinsos/PageHeader";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { SimBadge } from "@/components/ui/Badge";

export default function LaporanPage() {
  const { snapshot, anomalies, now, logAccess, mode } = useAppData();
  const report = useMemo(() => buildReport(snapshot.packages, anomalies, snapshot.disputes, now), [snapshot.packages, anomalies, snapshot.disputes, now]);
  const [summary, setSummary] = useState<{ lines: string[]; source: "gemini" | "aturan" } | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/laporan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ facts: reportFacts(report) }) });
      if (!res.ok) throw new Error();
      const body = (await res.json()) as { lines: string[]; source: "gemini" | "aturan" };
      setSummary(body.lines?.length ? body : { lines: fallbackSummary(report), source: "aturan" });
    } catch {
      setSummary({ lines: fallbackSummary(report), source: "aturan" });
    }
    setLoading(false);
  };

  useEffect(() => {
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const downloadCsv = () => {
    const blob = new Blob([reportCsv(report)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-sampai-2026-Q4-${witaDateKey(Date.now())}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    logAccess("UNDUH_LAPORAN_CSV", "laporan-2026-Q4");
    setMsg("Berkas CSV diunduh. Kolom dipisah titik koma agar langsung terbuka rapi di Excel berbahasa Indonesia.");
  };

  const print = () => {
    logAccess("CETAK_LAPORAN", "laporan-2026-Q4");
    window.print();
  };

  const totalRow = report.kpi;

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Laporan otomatis"
          desc="Disusun langsung dari data serah terima. Tidak ada rekap manual."
          actions={
            <>
              <Button variant="secondary" icon="download" onClick={downloadCsv}>
                Unduh CSV
              </Button>
              <Button icon="print" onClick={print}>
                Cetak / simpan PDF
              </Button>
            </>
          }
        />
        <p role="status" className="mb-4 text-body-md text-on-success-soft">
          {msg}
        </p>
      </div>

      <article aria-labelledby="judul-laporan" className="rounded-xl border border-border bg-surface p-6 print:border-0 print:p-0">
        <header className="border-b border-border pb-4">
          <h2 id="judul-laporan" className="text-headline-lg text-navy">
            Laporan Penyaluran Bansos Barang · SAMPAI Kota Makassar
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-body-md text-muted">
            Triwulan IV 2026 · dihasilkan {formatWaktuLengkap(report.generated_at)} · sumber {mode === "firebase" ? "Firestore" : "Mode Demo lokal"} <SimBadge />
          </p>
        </header>

        <section aria-labelledby="ringkasan-eksekutif" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="ringkasan-eksekutif" className="flex items-center gap-2 text-title-md">
              <Icon name="policy" size={18} /> Ringkasan eksekutif {summary ? (summary.source === "gemini" ? "(disusun Gemini)" : "(disusun dari aturan)") : ""}
            </h3>
            <Button variant="ghost" icon="refresh" onClick={generate} disabled={loading} className="no-print">
              {loading ? "Menyusun…" : "Susun ulang"}
            </Button>
          </div>
          {summary ? (
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-body-lg" aria-live="polite">
              {summary.lines.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-body-md text-muted" role="status">Menyusun ringkasan…</p>
          )}
        </section>

        <section aria-labelledby="tabel-laporan" className="mt-6">
          <h3 id="tabel-laporan" className="text-title-md">Rekap per kelurahan</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-body-md">
              <thead className="border-b border-border-strong text-label-sm text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3">Kelurahan</th>
                  <th scope="col" className="py-2 pr-3 text-right">Paket</th>
                  <th scope="col" className="py-2 pr-3 text-right">Tersalurkan</th>
                  <th scope="col" className="py-2 pr-3 text-right">Realisasi</th>
                  <th scope="col" className="py-2 pr-3 text-right">Terlambat &gt;24 jam</th>
                  <th scope="col" className="py-2 pr-3 text-right">Kejanggalan</th>
                  <th scope="col" className="py-2 text-right">Sanggah aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {report.rows.map((r) => (
                  <tr key={r.kelurahan}>
                    <th scope="row" className="py-2 pr-3 font-medium">Kel. {r.kelurahan} <span className="text-muted">({r.kecamatan})</span></th>
                    <td className="py-2 pr-3 text-right">{formatAngka(r.total)}</td>
                    <td className="py-2 pr-3 text-right">{formatAngka(r.delivered)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatPersen(r.delivered, r.total)}</td>
                    <td className="py-2 pr-3 text-right">{formatAngka(r.delayed)}</td>
                    <td className="py-2 pr-3 text-right">{formatAngka(r.anomalies)}</td>
                    <td className="py-2 text-right">{formatAngka(r.disputes)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-navy font-semibold tabular-nums">
                <tr>
                  <th scope="row" className="py-2 pr-3">Kota Makassar</th>
                  <td className="py-2 pr-3 text-right">{formatAngka(totalRow.total)}</td>
                  <td className="py-2 pr-3 text-right">{formatAngka(totalRow.delivered)}</td>
                  <td className="py-2 pr-3 text-right">{formatPersen(totalRow.delivered, totalRow.total)}</td>
                  <td className="py-2 pr-3 text-right">{formatAngka(totalRow.delayed)}</td>
                  <td className="py-2 pr-3 text-right">{formatAngka(totalRow.anomaliesOpen)}</td>
                  <td className="py-2 text-right">{formatAngka(report.disputesOpen)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section aria-labelledby="daftar-kejanggalan" className="mt-6">
          <h3 id="daftar-kejanggalan" className="text-title-md">Kejanggalan yang belum selesai</h3>
          {report.anomalies.length === 0 ? (
            <p className="mt-2 text-body-md text-muted">Tidak ada.</p>
          ) : (
            <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-body-md">
              {report.anomalies.map((a) => (
                <li key={a.id}>
                  <strong>{ANOMALY_TYPE_LABEL[a.type]}</strong>, Kel. {a.kelurahan}: {a.ai_summary ?? a.rule_summary}
                </li>
              ))}
            </ol>
          )}
        </section>

        <footer className="mt-6 border-t border-border pt-3 text-body-md text-muted">
          Setiap angka dihitung dari log serah terima. {mode === "firebase" ? "Di Firestore, log serah terima hanya bisa ditambah, tidak bisa diubah atau dihapus petugas (Security Rules)." : "Mode Demo menyimpan log di peramban ini untuk keperluan presentasi."} Prototipe Makassar Hackathon 2026, bukan dokumen resmi.
        </footer>
      </article>
    </div>
  );
}
